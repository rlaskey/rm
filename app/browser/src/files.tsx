import { z } from "zod";

import { type LocationHook } from "preact-iso/router";

import { dbFile } from "./data.ts";
import { SELECT_LIMIT } from "./site.ts";

export const GpsLinks = (props: z.infer<typeof dbFile>) => {
  if (props.lat == null || props.lng == null) return;

  return (
    <>
      <a
        href={`https://www.openstreetmap.org/?mlat=${props.lat}&mlon=${props.lng}&zoom=16`}
        target="_blank"
        rel="noopener"
      >
        OpenStreetMap
      </a>
      .{" "}
      <a
        href={`https://maps.apple.com/?q=${encodeURIComponent(String(props.id).padStart(4, "0"))}&ll=${props.lat},${props.lng}`}
        target="_blank"
        rel="noopener"
      >
        Apple Maps
      </a>
      .{" "}
    </>
  );
};

export const Files = (props: {
  prefix: string;
  files: z.infer<typeof dbFile>[];
  backFile: bigint | undefined;
  location: LocationHook;
}) => {
  if (!props.files.length) return;

  const goBack = () => {
    const q = { ...props.location.query };
    q["f"] = String(props.backFile);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  const goForth = () => {
    const q = { ...props.location.query };
    q["f"] = String(props.files[props.files.length - 1].id);
    props.location.route(
      props.location.path + "?" + new URLSearchParams(q).toString(),
    );
  };

  return (
    <>
      <h2>Files</h2>
      <div className="pager">
        <button type="button" disabled={!props.backFile} onClick={goBack}>
          Newer
        </button>
        <button
          type="button"
          disabled={props.files.length <= SELECT_LIMIT}
          onClick={goForth}
        >
          Older
        </button>
        <menu role="list">
          {props.files.slice(0, SELECT_LIMIT).map((f) => (
            <li key={f.id}>
              <a href={props.prefix + f.id}>#{String(f.id).padStart(4, "0")}</a>{" "}
              {f.content_type && " -- " + f.content_type}
              {f.title && " -- " + f.title}
            </li>
          ))}
        </menu>
      </div>
    </>
  );
};
