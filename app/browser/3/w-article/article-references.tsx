import { z } from "zod";

import { useState } from "preact/hooks";
import { type Signal } from "@preact/signals";

import type { SupportedMapsCBOR } from "../../../src/cbor.ts";

import { cborDecode } from "../../../src/cbor-decode.ts";
import { cborRequestInit } from "../../../src/cbor-encode.ts";

import { dbReference, mapToZodObject } from "../../src/data.ts";

export const ArticleReferences = (props: {
  articleId: bigint;
  references: Signal<z.infer<typeof dbReference>[]>;
}) => {
  const [found, setFound] = useState<z.infer<typeof dbReference>[]>([]);

  const unlink = (referenceId: bigint) => () =>
    fetch(
      `/3/articleReference?articleId=${props.articleId}&referenceId=${referenceId}`,
      { method: "DELETE" },
    ).then(() => {
      props.references.value = props.references.value.filter(
        (r) => r.id !== referenceId,
      );
    });

  const link = (reference: z.infer<typeof dbReference>) => () =>
    fetch(
      "/3/articleReference",
      cborRequestInit({
        article_id: props.articleId,
        reference_id: reference.id,
      }),
    ).then(() => {
      props.references.value = [...props.references.value, reference];
      setFound(found.filter((f) => f.id !== reference.id));
    });

  const search = (event: Event) => {
    event.preventDefault();

    const q = new FormData(event.currentTarget as HTMLFormElement).get(
      "search",
    ) as string;
    if (!q) return;

    fetch(
      "/2/q/r",
      cborRequestInit({ q, omit: props.references.value.map((r) => r.id) }),
    ).then(async (res) => {
      setFound(
        (cborDecode(await res.bytes()) as SupportedMapsCBOR[]).map((a) => {
          const spr = mapToZodObject(a, dbReference);
          if (!spr.success) throw new Error(spr.error.message);
          return spr.data;
        }),
      );
    });
  };

  return (
    <>
      <h2>Related References</h2>

      <ul>
        {props.references.value.map((r) => (
          <p key={r.id}>
            <button
              type="button"
              className="danger"
              onClick={unlink(r.id as bigint)}
            >
              Unlink
            </button>
            <a href={"/w/r/" + r.id}>#{String(r.id).padStart(4, "0")}</a>{" "}
            {r.name}
          </p>
        ))}
      </ul>

      <form onSubmit={search}>
        <label>
          Search
          <input type="search" name="search" minLength={1} />
        </label>

        {found.map((r) => (
          <p key={r.id}>
            <button type="button" onClick={link(r)}>
              Link
            </button>
            <a href={"/w/r/" + r.id}>#{String(r.id).padStart(4, "0")}</a>{" "}
            {r.name}
          </p>
        ))}
        <p>
          <button type="submit">Search</button>
        </p>
      </form>
    </>
  );
};
