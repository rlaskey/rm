import { z } from "zod";

import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { useLocation, useRoute } from "preact-iso/router";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

import { cborDecode } from "../../src/cbor-decode.ts";

import { dbArticle, dbReference, dbURL, mapToZodObject } from "./data.ts";

export const useReference = () => {
  const reference = useSignal<z.infer<typeof dbReference>>();
  const labeledURLs = useSignal<z.infer<typeof dbURL>[]>([]);
  const articles = useSignal<z.infer<typeof dbArticle>[]>([]);
  const references = useSignal<z.infer<typeof dbReference>[]>([]);

  const route = useRoute();
  const location = useLocation();

  useEffect(() => {
    if (route.params.id) {
      fetch("/2/reference/" + route.params.id).then(async (res) => {
        const r = cborDecode(await res.bytes()) as SupportedMapsCBOR;
        const sprR = mapToZodObject(
          r.get("reference") as SupportedMapsCBOR,
          dbReference,
        );
        if (!sprR.success) throw new Error(sprR.error.message);
        reference.value = sprR.data;

        labeledURLs.value = (r.get("labeledURLs") as SupportedMapsCBOR[]).map(
          (x) => {
            const spr = mapToZodObject(x, dbURL);
            if (!spr.success) throw new Error(spr.error.message);
            return spr.data;
          },
        );

        articles.value = (r.get("articles") as SupportedMapsCBOR[]).map((x) => {
          const spr = mapToZodObject(x, dbArticle);
          if (!spr.success) throw new Error(spr.error.message);
          return spr.data;
        });

        references.value = (r.get("references") as SupportedMapsCBOR[]).map(
          (x) => {
            const spr = mapToZodObject(x, dbReference);
            if (!spr.success) throw new Error(spr.error.message);
            return spr.data;
          },
        );
      });
    }
  }, [location.url]);

  return {
    articles,
    labeledURLs,
    reference,
    references,
    location,
  };
};
