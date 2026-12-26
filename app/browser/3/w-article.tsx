import { useState } from "preact/hooks";

import { cborDecode } from "../../src/cbor-decode.ts";
import { cborRequestInit } from "../../src/cbor-encode.ts";

import { formToZodObject, mapToZodObject } from "../src/data.ts";
import { epochSecondsToLocal } from "../src/dates.ts";
import { Status, statusState } from "../src/status.tsx";
import { unsavedArticle, useArticle } from "../src/use-article.ts";

import { PairArticles } from "./w-article/pair-articles.tsx";
import { ArticleReferences } from "./w-article/article-references.tsx";
import { SupportedMapsCBOR } from "../../src/cbor.ts";

export const WriteArticle = () => {
  const { article, articles, references, location } = useArticle();
  const [status, setStatus] = useState(statusState());

  if (!article.value) return null;

  const publishedNull = (event: Event): void => {
    event.preventDefault();
    const current = article.value;
    if (!current) return;
    article.value = { ...current, published: null };
  };

  const publishedMeow = (event: Event): void => {
    event.preventDefault();
    const current = article.value;
    if (!current) return;
    article.value = {
      ...current,
      published: BigInt(Math.floor(new Date().getTime() / 1000)),
    };
  };

  const submit = (event: Event) => {
    event.preventDefault();
    setStatus(statusState());
    const form = event.currentTarget as HTMLFormElement;
    const current = article.value;
    if (!current) return;

    if (current.id) {
      const sprI = formToZodObject(form, unsavedArticle);
      if (!sprI.success) {
        setStatus(statusState(sprI.error.message));
        return;
      }

      fetch(
        "/3/article/" + String(BigInt(current.id as number | bigint)),
        cborRequestInit(sprI.data),
      )
        .then(async (res) => {
          if (!res.ok) throw new Error((await res.text()) || "Save failed.");
          const sprO = mapToZodObject(
            cborDecode(await res.bytes()) as SupportedMapsCBOR,
            unsavedArticle,
          );
          if (!sprO.success) throw new Error(sprO.error.message);

          article.value = sprO.data;
          setStatus(statusState("Saved."));
        })
        .catch((e: Error) => {
          setStatus(statusState(String(e.message || e), "error"));
        });
    } else {
      const sprU = formToZodObject(form, unsavedArticle);
      if (!sprU.success) {
        setStatus(statusState(sprU.error.message));
        return;
      }

      fetch("/3/article", cborRequestInit(sprU.data))
        .then(async (res) => {
          if (!res.ok) throw new Error((await res.text()) || "Update failed.");
          const d = cborDecode(await res.bytes()) as number | bigint;
          location.route("/w/a/" + d);
        })
        .catch((e) => setStatus(statusState(String(e.message || e), "error")));
    }
  };

  return (
    <>
      <h1>
        Article
        {article.value.id && ": " + String(article.value.id).padStart(4, "0")}
      </h1>
      <form key={String(article.value.id ?? "new")} onSubmit={submit}>
        <textarea
          required
          name="words"
          rows={7}
          defaultValue={article.value.words}
        />

        <div>
          Published.{" "}
          {article.value.published !== null ? (
            <>
              <button type="button" className="danger" onClick={publishedNull}>
                Clear
              </button>
              <input
                type="datetime-local"
                name="published"
                defaultValue={epochSecondsToLocal(article.value.published)}
              />
            </>
          ) : (
            <>
              <button type="button" onClick={publishedMeow}>
                Set
              </button>
              <input type="text" name="published" value="" readOnly />
            </>
          )}
        </div>

        <label>
          Title
          <input
            type="text"
            name="title"
            defaultValue={article.value.title ?? ""}
          />
        </label>

        <Status {...status} />
        <p>
          <button type="submit">Save</button>
        </p>
      </form>

      {article.value.id && (
        <>
          <hr />
          <ArticleReferences
            articleId={article.value.id}
            references={references}
          />

          <hr />
          <PairArticles articleId={article.value.id} articles={articles} />
        </>
      )}
    </>
  );
};
