import { z } from "zod";

import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { useLocation, useRoute } from "preact-iso/router";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

import { cborDecode } from "../../src/cbor-decode.ts";

import { dbFile, mapToZodObject } from "./data.ts";

export const useFile = (prefix: string = "/2/file/") => {
  const file = useSignal<z.infer<typeof dbFile> | null>(null);
  const newer = useSignal<bigint>();
  const older = useSignal<bigint>();

  const route = useRoute();
  const location = useLocation();

  useEffect(() => {
    const ac = new AbortController();

    file.value = null;

    if (route.params.id) {
      fetch(prefix + route.params.id, { signal: ac.signal })
        .then(async (res) => {
          const r = cborDecode(await res.bytes()) as SupportedMapsCBOR;

          const spr = mapToZodObject(
            r.get("file") as SupportedMapsCBOR,
            dbFile,
          );
          if (!spr.success) throw new Error(spr.error.message);
          file.value = spr.data;
          const n = r.get("newer") as bigint | undefined;
          const o = r.get("older") as bigint | undefined;
          newer.value = n == null ? undefined : BigInt(n);
          older.value = o == null ? undefined : BigInt(o);
        })
        .catch((e) => {
          if (!ac.signal.aborted) throw e;
        });
    }

    return () => ac.abort();
  }, [location.url]);

  return { file, newer, older };
};
