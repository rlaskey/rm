import { useState } from "preact/hooks";

import { cborDecode } from "../../src/cbor-decode.ts";
import { cborRequestInit } from "../../src/cbor-encode.ts";

import { dbReference, formToZodObject, mapToZodObject } from "../src/data.ts";
import { Status, statusState } from "../src/status.tsx";
import { useReference } from "../src/use-reference.ts";

import { LabeledURLs } from "./w-reference/url.tsx";
import { ReferenceArticles } from "./w-reference/reference-articles.tsx";
import { PairReferences } from "./w-reference/pair-references.tsx";
import { SupportedMapsCBOR } from "../../src/cbor.ts";

export const WriteReference = () => {
  const { articles, labeledURLs, reference, references, location } =
    useReference();
  const [status, setStatus] = useState(statusState());

  if (!reference.value) return null;

  const submit = (event: Event) => {
    event.preventDefault();
    setStatus(statusState(""));
    const form = event.currentTarget as HTMLFormElement;

    if (reference.value?.id) {
      const sprI = formToZodObject(form, dbReference.omit({ id: true }));
      if (!sprI.success) return setStatus(statusState(sprI.error.message));

      fetch(
        "/3/reference/" + String(BigInt(reference.value.id as number | bigint)),
        cborRequestInit(sprI.data),
      )
        .then(async (res) => {
          if (!res.ok) throw new Error((await res.text()) || "Save failed.");
          const sprO = mapToZodObject(
            cborDecode(await res.bytes()) as SupportedMapsCBOR,
            dbReference,
          );
          if (!sprO.success) throw new Error(sprO.error.message);
          reference.value = sprO.data;
          setStatus(statusState("Saved."));
        })
        .catch((e: Error) => {
          setStatus(statusState(String(e.message || e), "error"));
        });
    } else {
      const sprI = formToZodObject(form, dbReference.omit({ id: true }));
      if (!sprI.success) return setStatus(statusState(sprI.error.message));

      fetch("/3/reference", cborRequestInit(sprI.data))
        .then(async (res) => {
          const d = cborDecode(await res.bytes()) as number | bigint;
          location.route("/w/r/" + d);
        })
        .catch((e) => setStatus(statusState(String(e.message || e), "error")));
    }
  };

  return (
    <>
      <h1>
        Reference
        {reference.value.id &&
          ": " + String(reference.value.id).padStart(4, "0")}
      </h1>
      <form key={String(reference.value.id ?? "new")} onSubmit={submit}>
        <label>
          Name
          <input
            type="text"
            required
            name="name"
            defaultValue={reference.value.name}
          />
        </label>

        <Status {...status} />
        <p>
          <button type="submit">Save</button>
        </p>
      </form>

      {reference.value.id && (
        <>
          <hr />
          <LabeledURLs
            referenceId={reference.value.id}
            labeledURLs={labeledURLs}
          />

          <hr />
          <ReferenceArticles
            referenceId={reference.value.id}
            articles={articles}
          />

          <hr />
          <PairReferences
            referenceId={BigInt(reference.value.id)}
            references={references}
          />
        </>
      )}
    </>
  );
};
