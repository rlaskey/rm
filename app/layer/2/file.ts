import { type Middleware } from "../../src/framework.ts";

import { cborResponse } from "../../src/cbor-encode.ts";
import { client } from "../../src/sqlite.ts";
import { GetObjectCommand, s3, toKey } from "../../src/s3.ts";
import { getId } from "../../src/url.ts";

export const getBytes: Middleware = async (ctx, _) => {
  const id = getId("/2/bytes/", ctx.url.pathname);
  if (!id) return;

  const fromS3 = await s3.send(
    new GetObjectCommand({ Key: toKey(BigInt(id)) }),
  );

  const headers = new Headers({
    "Cache-Control": "max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });

  const s3ContentType = fromS3.headers.get("content-type");
  if (s3ContentType) headers.set("Content-Type", s3ContentType);

  ctx.res = new Response(fromS3.body, { headers });
};

export const getFile: Middleware = async (ctx, _) => {
  const id = getId("/2/file/", ctx.url.pathname);
  if (!id) return;

  const f = (await client.execute("SELECT * FROM file WHERE id = ?", [id]))
    .rows[0];
  if (!f) return;

  const file: Record<string, unknown> = { ...f };
  delete file.name;
  delete file.show_created;
  delete file.show_gps;

  if (!f.show_created) delete file.created;
  if (!f.show_gps) {
    delete file.lat;
    delete file.lng;
  }

  const newer = (
    await client.execute(
      "SELECT id FROM file WHERE id > ? ORDER BY id ASC LIMIT 1",
      [id],
    )
  ).rows[0]?.id as bigint | undefined;
  const older = (
    await client.execute(
      "SELECT id FROM file WHERE id < ? ORDER BY id DESC LIMIT 1",
      [id],
    )
  ).rows[0]?.id as bigint | undefined;

  ctx.res = cborResponse({ file, newer, older });
};
