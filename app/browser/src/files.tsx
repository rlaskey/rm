import { z } from "zod";

import { useEffect, useRef, useState } from "preact/hooks";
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

export const DisplayFile = (props: {
  file: z.infer<typeof dbFile>;
  newer?: bigint;
  older?: bigint;
  onNavigate?: (id: bigint) => void;
}) => {
  const [fillViewport, setFillViewport] = useState(false);
  const pointerStart = useRef<{ x: number; y: number; id: number } | null>(
    null,
  );

  const isRtl = () =>
    getComputedStyle(document.documentElement).direction === "rtl";

  const cycle = () => setFillViewport((z) => !z);

  const navigate = (forward: boolean) => {
    const id = forward ? props.newer : props.older;
    if (id != null) props.onNavigate?.(id);
  };

  const tap = (event: PointerEvent) => {
    if (fillViewport && props.onNavigate) {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;

      if (isRtl() ? x < 0.2 : x > 0.8) return navigate(true);
      if (isRtl() ? x > 0.8 : x < 0.2) return navigate(false);
    }

    cycle();
  };

  useEffect(() => {
    if (!fillViewport || !props.onNavigate) return;
    const onKey = (event: KeyboardEvent) => {
      const forward = isRtl()
        ? event.key === "ArrowLeft"
        : event.key === "ArrowRight";
      const back = isRtl()
        ? event.key === "ArrowRight"
        : event.key === "ArrowLeft";
      if (forward) navigate(true);
      else if (back) navigate(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const imagePointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };

    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const imagePointerUp = (event: PointerEvent) => {
    const start = pointerStart.current;
    if (!start || event.pointerId !== start.id) return;

    pointerStart.current = null;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (
      fillViewport &&
      props.onNavigate &&
      Math.abs(dx) >= 40 &&
      Math.abs(dx) > Math.abs(dy)
    )
      return navigate(isRtl() ? dx > 0 : dx < 0);

    tap(event);
  };

  const imagePointerCancel = () => {
    pointerStart.current = null;
  };

  return (
    props.file.id && (
      <>
        <h1>
          File{props.file.id && ": " + String(props.file.id).padStart(4, "0")}
          {props.file.title && " -- " + props.file.title}
        </h1>

        <p>
          {props.file.content_type?.startsWith("image/") ? (
            <img
              className={"pointer" + (fillViewport ? " fill-viewport" : "")}
              src={"/2/bytes/" + props.file.id}
              onPointerDown={imagePointerDown}
              onPointerUp={imagePointerUp}
              onPointerCancel={imagePointerCancel}
            />
          ) : props.file.content_type?.startsWith("audio/") ? (
            <audio controls src={"/2/bytes/" + props.file.id}></audio>
          ) : props.file.content_type?.startsWith("video/") ? (
            <video controls src={"/2/bytes/" + props.file.id}></video>
          ) : (
            <a href={"/2/bytes/" + props.file.id}>Download</a>
          )}
        </p>

        {props.file.created && (
          <p>
            <strong>Created</strong> {epochSecondsToLocal(props.file.created)}{" "}
            -- {epochSecondsToUTC(props.file.created)} UTC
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
