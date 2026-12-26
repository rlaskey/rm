import { z } from "zod";

import { useEffect } from "preact/hooks";
import { useSignal } from "@preact/signals";
import { useLocation, useRoute } from "preact-iso/router";

import type { SupportedMapsCBOR } from "../../src/cbor.ts";

import { cborDecode } from "../../src/cbor-decode.ts";

import { dbArticle, dbReference, mapToZodObject } from "./data.ts";

export const unsavedArticle = dbArticle.partial({ id: true });

export const useArticle = () => {
  const article = useSignal<z.infer<typeof unsavedArticle> | null>(null);
  const articles = useSignal<z.infer<typeof dbArticle>[]>([]);
  const references = useSignal<z.infer<typeof dbReference>[]>([]);

  const route = useRoute();
  const location = useLocation();

  useEffect(() => {
    const ac = new AbortController();

    if (route.params.id) {
      article.value = null;

      fetch("/2/article/" + route.params.id, { signal: ac.signal })
        .then(async (res) => {
          const r = cborDecode(await res.bytes()) as SupportedMapsCBOR;

          const sprA = mapToZodObject(
            r.get("article") as SupportedMapsCBOR,
            dbArticle,
          );
          if (!sprA.success) throw new Error(sprA.error.message);
          article.value = sprA.data;

          articles.value = (r.get("articles") as SupportedMapsCBOR[]).map(
            (x) => {
              const spr = mapToZodObject(x, dbArticle);
              if (!spr.success) throw new Error(spr.error.message);
              return spr.data;
            },
          );

          references.value = (r.get("references") as SupportedMapsCBOR[]).map(
            (x) => {
              const spr = mapToZodObject(x, dbReference);
              if (!spr.success) throw new Error(spr.error.message);
              return spr.data;
            },
          );
        })
        .catch((e) => {
          if (!ac.signal.aborted) throw e;
        });
    } else {
      article.value = { words: "", published: null, title: null };
    }

    return () => ac.abort();
  }, [location.url]);

  return { article, articles, references, location };
};
