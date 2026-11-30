import type { InValue } from "@libsql/client";

import { dbFile, mapToZodObject } from "../../browser/src/data.ts";

import { cborDecode } from "../../src/cbor-decode.ts";
import { cborResponse } from "../../src/cbor-encode.ts";
import {
  EXIF_IDENTIFY_FORMAT,
  type ExifColumns,
  rawExifToColumns,
  identifyLineToRawExif,
} from "../../src/exif.ts";
import { Context, Middleware } from "../../src/framework.ts";
import { r400 } from "../../src/response.ts";
import { PutObjectCommand, s3, toKey } from "../../src/s3.ts";
import { client } from "../../src/sqlite.ts";
import { getId } from "../../src/url.ts";

// also: ["-colorspace", "RGB"]
const MAGICK_ARGS = [
  "-",
  "-resize",
  "2048x2048^>",
  "-resize",
  "8192x8192>",
  "+profile",
  "!icc,*",
  "avif:-",
];

type BACT = [Uint8Array<ArrayBuffer>, string | null];

const toAVIF = async (bytes: Uint8Array<ArrayBuffer>): Promise<BACT> => {
  const proc = Bun.spawn(["magick", ...MAGICK_ARGS], {
    stdin: bytes,
    stdout: "pipe",
    stderr: "pipe",
  } as const);

  const converted = new Uint8Array(
    await new Response(proc.stdout).arrayBuffer(),
  );
  const exited = await proc.exited;
  if (exited !== 0) {
    const stderr = (await new Response(proc.stderr).text()).trim();
    throw new Error("magick exited " + exited + (stderr ? ": " + stderr : ""));
  }
  return [converted, "image/avif"];
};

const process = async (
  bytes: Uint8Array<ArrayBuffer>,
  contentType: string | null,
): Promise<BACT> => {
  if (contentType?.startsWith("image/")) {
    return await toAVIF(bytes);
  }

  return [bytes, contentType];
};

const identifyExif = async (
  bytes: Uint8Array<ArrayBuffer>,
): Promise<ExifColumns> => {
  const proc = Bun.spawn(
    ["magick", "identify", "-format", EXIF_IDENTIFY_FORMAT, "-"],
    { stdin: bytes, stdout: "pipe", stderr: "ignore" } as const,
  );
  const line = await new Response(proc.stdout).text();
  await proc.exited;
  return rawExifToColumns(identifyLineToRawExif(line));
};

const cleanName = (name: string | null): string | null =>
  name?.split(/[\\/]/).pop()?.trim() || null;

type ParsedUpload = [Uint8Array<ArrayBuffer>, string | null, string | null];

const parseUpload = async (req: Request): Promise<ParsedUpload | null> => {
  let part: unknown;
  try {
    part = (await req.formData()).get("file");
  } catch {
    return null;
  }
  if (!(part instanceof File)) return null;
  return [
    new Uint8Array(await part.arrayBuffer()),
    part.type || null,
    part.name || null,
  ];
};

const putFileBytes = async (
  id: bigint | null,
  reqBytes: Uint8Array<ArrayBuffer>,
  reqContentType: string | null,
  reqName: string | null,
): Promise<bigint> => {
  const derived: ExifColumns = reqContentType?.startsWith("image/")
    ? await identifyExif(reqBytes)
    : { created: null, lat: null, lng: null };
  const [bytes, contentType] = await process(reqBytes, reqContentType);
  const sha256 = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));

  const tx = await client.transaction("write");
  try {
    let targetId = id;
    if (targetId === null) {
      const { lastInsertRowid } = await tx.execute({
        sql: "INSERT INTO file (sha256, content_type, name, created, lat, lng) VALUES (?, ?, ?, ?, ?, ?)",
        args: [
          sha256,
          contentType,
          cleanName(reqName),
          derived.created,
          derived.lat,
          derived.lng,
        ],
      });
      if (lastInsertRowid === undefined) {
        throw new Error("INSERT failed.");
      }
      targetId = lastInsertRowid;
    } else {
      // conditional import: re-upload fills only fields that are still empty
      await tx.execute({
        sql: "UPDATE file SET sha256 = ?, content_type = ?, name = COALESCE(name, ?), created = COALESCE(created, ?), lat = COALESCE(lat, ?), lng = COALESCE(lng, ?) WHERE id = ?",
        args: [
          sha256,
          contentType,
          cleanName(reqName),
          derived.created,
          derived.lat,
          derived.lng,
          targetId,
        ],
      });
    }
    await s3.send(
      new PutObjectCommand({
        Key: toKey(targetId),
        Body: bytes,
      }),
    );
    await tx.commit();
    return targetId;
  } finally {
    tx.close();
  }
};

const uploadError = (ctx: Context, e: unknown): void => {
  let error = e;
  while (error instanceof SuppressedError) error = error.suppressed;

  let message =
    error instanceof Error ? String(error.message) : "Unknown error w/ UPLOAD.";
  if (message.startsWith("SQLITE_CONSTRAINT: UNIQUE constraint")) {
    message = "file already uploaded.";
  }
  ctx.res = new Response(message, { status: 400 });
};

export const getFile: Middleware = async (ctx, _) => {
  const id = getId("/3/file/", ctx.url.pathname);
  if (!id) return;

  const f = (await client.execute("SELECT * FROM file WHERE id = ?", [id]))
    .rows[0];
  if (!f) return;

  ctx.res = cborResponse({ file: f });
};

export const insertFile: Middleware = async (ctx, _) => {
  const parsed = await parseUpload(ctx.req);
  if (!parsed) {
    ctx.res = r400;
    return;
  }
  const [reqBytes, reqContentType, reqName] = parsed;

  try {
    ctx.res = cborResponse(
      await putFileBytes(null, reqBytes, reqContentType, reqName),
    );
  } catch (e) {
    uploadError(ctx, e);
  }
};

export const updateFileBytes: Middleware = async (ctx, _) => {
  const id = getId("/3/file/bytes/", ctx.url.pathname);
  if (!id) return;

  const parsed = await parseUpload(ctx.req);
  if (!parsed) {
    ctx.res = r400;
    return;
  }
  const [reqBytes, reqContentType, reqName] = parsed;

  try {
    await putFileBytes(id, reqBytes, reqContentType, reqName);
    ctx.res = cborResponse(null);
  } catch (e) {
    uploadError(ctx, e);
  }
};

export const updateFileMeta: Middleware = async (ctx, _) => {
  const id = getId("/3/file/meta/", ctx.url.pathname);
  if (!id) return;

  const r = cborDecode(await ctx.req.bytes());
  if (!(r instanceof Map)) {
    ctx.res = r400;
    return;
  }

  const spr = mapToZodObject(
    r,
    dbFile.pick({
      title: true,
      name: true,
      created: true,
      show_created: true,
      show_gps: true,
    }),
  );
  if (!spr.success) {
    ctx.res = r400;
    return;
  }

  if (
    (
      await client.execute({
        sql:
          "UPDATE file SET " +
          Object.keys(spr.data)
            .map((k) => k + " = ?")
            .join(", ") +
          " WHERE id = ?",
        args: [...(Object.values(spr.data) as InValue[]), id],
      })
    ).rowsAffected !== 1
  ) {
    ctx.res = new Response("UPDATE failed.", { status: 500 });
    return;
  }

  const select = (await client.execute("SELECT * FROM file WHERE id = ?", [id]))
    .rows[0];
  if (!select) {
    ctx.res = new Response("SELECT failed.", { status: 500 });
    return;
  }

  ctx.res = cborResponse(select);
};
