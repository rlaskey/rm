import { z } from "zod";

import { type LocationHook } from "preact-iso/router";

import { dbArticle } from "./data.ts";
import { epochSecondsToLocal } from "./dates.ts";
import { SELECT_LIMIT } from "./site.ts";

export const ArticleA = (props: {
  prefix: string;
  a: z.infer<typeof dbArticle>;
}) => (
  <>
    <a href={props.prefix + props.a.id}>
      #{String(props.a.id).padStart(4, "0")}
    </a>
    {props.a.published &&
      " -- " + epochSecondsToLocal(props.a.published).replace("T", " ")}
    {props.a.title && " -- " + props.a.title}
    {" -- " + props.a.words}
  </>
);

export const PublishedArticles = (props: {
  prefix: string;
  published: z.infer<typeof dbArticle>[];
  backPublished: [bigint, bigint] | undefined;
  location: LocationHook;
}) => {
  if (!props.published.length) return;

  const goBack = () => {
    const q = { ...props.location.query };
    if (!props.backPublished) return;
    q["pPublished"] = String(props.backPublished[0]);
    q["pID"] = String(props.backPublished[1]);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  const goForth = () => {
    const q = { ...props.location.query };
    const last = props.published[props.published.length - 1];
    q["pPublished"] = String(last.published);
    q["pID"] = String(last.id);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  return (
    <>
      <h2>Articles: Published</h2>
      <div className="pager">
        <button type="button" disabled={!props.backPublished} onClick={goBack}>
          Newer
        </button>
        <button
          type="button"
          disabled={props.published.length <= SELECT_LIMIT}
          onClick={goForth}
        >
          Older
        </button>
        <menu role="list">
          {props.published.slice(0, SELECT_LIMIT).map((a) => (
            <li key={a.id}>
              <ArticleA prefix={props.prefix} a={a} />
            </li>
          ))}
        </menu>
      </div>
    </>
  );
};

export const DraftArticles = (props: {
  prefix: string;
  drafts: z.infer<typeof dbArticle>[];
  backDraft: bigint;
  location: LocationHook;
}) => {
  if (!props.drafts.length) return;

  const goBack = () => {
    const q = { ...props.location.query };
    q["d"] = String(props.backDraft);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  const goForth = () => {
    const q = { ...props.location.query };
    q["d"] = String(props.drafts[props.drafts.length - 1].id);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  return (
    <>
      <h2>Articles: Drafts</h2>
      <div className="pager">
        <button type="button" disabled={props.backDraft <= 0n} onClick={goBack}>
          Older
        </button>
        <button
          type="button"
          disabled={props.drafts.length <= SELECT_LIMIT}
          onClick={goForth}
        >
          Newer
        </button>
        <menu role="list">
          {props.drafts.slice(0, SELECT_LIMIT).map((a) => (
            <li key={a.id}>
              <ArticleA prefix={props.prefix} a={a} />
            </li>
          ))}
        </menu>
      </div>
    </>
  );
};
