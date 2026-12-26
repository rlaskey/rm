import { z } from "zod";

import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { useLocation } from "preact-iso/router";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

import { cborDecode } from "../../src/cbor-decode.ts";

import { dbArticle, dbFile, dbReference, mapToZodObject } from "./data.ts";

export const useIndex = () => {
  const files = useSignal<z.infer<typeof dbFile>[]>([]);
  const backFile = useSignal<bigint>();

  const drafts = useSignal<z.infer<typeof dbArticle>[]>([]);
  const backDraft = useSignal(0n);

  const published = useSignal<z.infer<typeof dbArticle>[]>([]);
  const backPublished = useSignal<[bigint, bigint]>();

  const references = useSignal<z.infer<typeof dbReference>[]>([]);
  const backReference = useSignal<bigint>();

  const location = useLocation();

  useEffect(() => {
    const ac = new AbortController();

    const filteredQ: Record<string, string> = {};
    ["f", "d", "pPublished", "pID", "r"].forEach((searchParam) => {
      const found = location.query[searchParam];
      if (found) filteredQ[searchParam] = found;
    });
    const searchParams = new URLSearchParams(filteredQ);
    fetch("/2?" + searchParams.toString(), { signal: ac.signal })
      .then(async (res) => {
        const r = cborDecode(await res.bytes()) as SupportedMapsCBOR;

        files.value = (r.get("files") as SupportedMapsCBOR[]).map((x) => {
          const spr = mapToZodObject(x, dbFile);
          if (!spr.success) throw new Error(spr.error.message);
          return spr.data;
        });
        backFile.value = BigInt(
          (r.get("backFile") as bigint | undefined) || 0n,
        );

        drafts.value = (r.get("drafts") as SupportedMapsCBOR[]).map((x) => {
          const spr = mapToZodObject(x, dbArticle);
          if (!spr.success) throw new Error(spr.error.message);
          return spr.data;
        });
        backDraft.value = BigInt(
          (r.get("backDraft") as bigint | undefined) || 0n,
        );

        published.value = (r.get("published") as SupportedMapsCBOR[]).map(
          (x) => {
            const spr = mapToZodObject(x, dbArticle);
            if (!spr.success) throw new Error(spr.error.message);
            return spr.data;
          },
        );
        backPublished.value = r.get("backPublished") as
          [bigint, bigint] | undefined;

        references.value = (r.get("references") as SupportedMapsCBOR[]).map(
          (x) => {
            const spr = mapToZodObject(x, dbReference);
            if (!spr.success) throw new Error(spr.error.message);
            return spr.data;
          },
        );
        backReference.value = r.get("backReference") as bigint | undefined;
      })
      .catch((e) => {
        if (!ac.signal.aborted) throw e;
      });

    return () => ac.abort();
  }, [location.url]);

  return {
    files,
    backFile,
    drafts,
    backDraft,
    published,
    backPublished,
    references,
    backReference,
    location,
  };
};
