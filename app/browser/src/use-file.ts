import { z } from "zod";

import { useEffect, useState } from "preact/hooks";
import { useLocation, useRoute } from "preact-iso/router";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

import { cborDecode } from "../../src/cbor-decode.ts";

import { dbFile, mapToZodObject } from "./data.ts";

export const useFile = (prefix: string = "/2/file/") => {
  const [file, setFile] = useState<z.infer<typeof dbFile> | null>(null);
  const [newer, setNewer] = useState<bigint | undefined>();
  const [older, setOlder] = useState<bigint | undefined>();

  const route = useRoute();
  const location = useLocation();

  useEffect(() => {
    if (route.params.id) {
      fetch(prefix + route.params.id).then(async (res) => {
        const r = cborDecode(await res.bytes()) as SupportedMapsCBOR;
        const spr = mapToZodObject(r.get("file") as SupportedMapsCBOR, dbFile);
        if (!spr.success) throw new Error(spr.error.message);
        setFile(spr.data);
        const n = r.get("newer") as bigint | undefined;
        const o = r.get("older") as bigint | undefined;
        setNewer(n == null ? undefined : BigInt(n));
        setOlder(o == null ? undefined : BigInt(o));
      });
    }
  }, [location.url]);

  return { file, setFile, newer, older };
};
