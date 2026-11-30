import { z } from "zod";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

export const dbArticle = z.object({
  id: z.coerce.bigint(),
  words: z.string(),
  published: z.coerce.bigint().nullable().meta({ epochSeconds: true }),
  title: z.string().nullable(),
});

export const dbFile = z.object({
  id: z.coerce.bigint(),
  sha256: z.instanceof(Uint8Array),
  content_type: z.string().nullable(),
  title: z.string().nullable(),
  // nullish: layer 2 sends these as undefined (values not transmitted)
  name: z.string().nullish(),
  created: z.coerce.bigint().nullish().meta({ epochSeconds: true }),
  show_created: z.coerce.number().nullish(),
  lat: z.number().nullish(),
  lng: z.number().nullish(),
  show_gps: z.coerce.number().nullish(),
});

export const dbReference = z.object({
  id: z.coerce.bigint(),
  name: z.string().trim().min(1),
});

export const dbURL = z.object({
  id: z.url(),
  reference_id: z.coerce.bigint(),
  label: z.string().trim().nullable(),
});

export const mapToZodObject = <T extends z.ZodObject>(
  input: SupportedMapsCBOR,
  schema: T,
) => {
  const record: Record<string, unknown> = {};
  Object.keys(schema.shape).forEach((c) => (record[c] = input.get(c)));
  return schema.safeParse(record);
};

export const formToZodObject = <T extends z.ZodObject>(
  form: HTMLFormElement,
  schema: T,
) => {
  const formData = new FormData(form);
  const record: Record<string, unknown> = {};

  Object.keys(schema.shape).forEach((c) => {
    const values = formData.getAll(c);
    if (values.length === 0) return;
    const value = values.length === 1 ? values[0] : values;
    if (typeof value !== "string") return;

    if (schema.shape[c].isNullable() && !value) {
      record[c] = null;
    } else if (schema.shape[c].isOptional() && !value) {
      record[c] = undefined;
    } else if (schema.shape[c].meta()?.["epochSeconds"] === true) {
      record[c] = BigInt(new Date(value).getTime() / 1000);
    } else {
      record[c] = value;
    }
  });

  return schema.safeParse(record);
};
