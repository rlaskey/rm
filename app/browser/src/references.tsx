import { z } from "zod";

import { type LocationHook } from "preact-iso/router";

import { dbReference } from "./data.ts";
import { SELECT_LIMIT } from "./site.ts";

export const References = (props: {
  prefix: string;
  references: z.infer<typeof dbReference>[];
  backReference: bigint | undefined;
  location: LocationHook;
}) => {
  if (!props.references.length) return;

  const goBack = () => {
    const q = { ...props.location.query };
    q["r"] = String(props.backReference);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  const goForth = () => {
    const q = { ...props.location.query };
    q["r"] = String(props.references[props.references.length - 1].id);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  return (
    <>
      <h2>References</h2>
      <div className="pager">
        <button type="button" disabled={!props.backReference} onClick={goBack}>
          Newer
        </button>
        <button
          type="button"
          disabled={props.references.length <= SELECT_LIMIT}
          onClick={goForth}
        >
          Older
        </button>
        <menu role="list">
          {props.references.slice(0, SELECT_LIMIT).map((r) => (
            <li key={r.id}>
              <a href={props.prefix + r.id}>#{String(r.id).padStart(4, "0")}</a>{" "}
              {r.name}
            </li>
          ))}
        </menu>
      </div>
    </>
  );
};
