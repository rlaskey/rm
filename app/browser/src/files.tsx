import { z } from "zod";

import { type LocationHook } from "preact-iso/router";

import { dbFile } from "./data.ts";
import { epochSecondsToLocal, epochSecondsToUTC } from "../src/dates.ts";
import { SELECT_LIMIT } from "./site.ts";

export const GpsLinks = (props: z.infer<typeof dbFile>) => {
  if (props.lat == null || props.lng == null) return;

  return (
    <p>
      <strong>GPS</strong> {props.lat.toFixed(6)}, {props.lng.toFixed(6)}.{" "}
      <a
        href={`https://www.openstreetmap.org/?mlat=${props.lat}&mlng=${props.lng}#map=17/${props.lat}/${props.lng}`}
        target="_blank"
        rel="noopener"
      >
        OpenStreetMap
      </a>
      .{" "}
      <a
        href={`https://maps.apple.com/?ll=${props.lat},${props.lng}&z=17`}
        target="_blank"
        rel="noopener"
      >
        Apple Maps
      </a>
    </p>
  );
};

export const DisplayFile = (props: z.infer<typeof dbFile>) => {
  const imageCycle = (event: Event) => {
    const e = event.currentTarget as HTMLElement;

    if (e.classList.contains("fill-viewport")) {
      e.classList.remove("fill-viewport");
      e.classList.add("full-bleed");
    } else if (e.classList.contains("full-bleed")) {
      e.classList.remove("full-bleed");
    } else {
      e.classList.add("fill-viewport");
    }
  };

  return (
    props.id && (
      <>
        <h1>
          File{props.id && ": " + String(props.id).padStart(4, "0")}
          {props.title && " -- " + props.title}
        </h1>

        <p>
          {(props.content_type as string)?.startsWith("image/") ? (
            <img
              className="pointer"
              src={"/2/bytes/" + props.id}
              onClick={imageCycle}
            />
          ) : (props.content_type as string)?.startsWith("audio/") ? (
            <audio controls src={"/2/bytes/" + props.id}></audio>
          ) : (props.content_type as string)?.startsWith("video/") ? (
            <video controls src={"/2/bytes/" + props.id}></video>
          ) : (
            <a href={"/2/bytes/" + props.id}>Download</a>
          )}
        </p>

        {props.created && (
          <p>
            <strong>Created</strong> {epochSecondsToLocal(props.created)} --{" "}
            {epochSecondsToUTC(props.created)} UTC
          </p>
        )}
      </>
    )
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
      <menu role="list">
        {props.files.slice(0, SELECT_LIMIT).map((f) => (
          <li key={f.id}>
            <a href={props.prefix + f.id}>#{String(f.id).padStart(4, "0")}</a>{" "}
            {f.content_type && " -- " + f.content_type}
            {f.title && " -- " + f.title}
          </li>
        ))}
      </menu>
      <p>
        {!!props.backFile && (
          <button type="button" onClick={goBack}>
            Newer
          </button>
        )}
        {props.files.length > SELECT_LIMIT && (
          <button type="button" onClick={goForth}>
            Older
          </button>
        )}
      </p>
    </>
  );
};
