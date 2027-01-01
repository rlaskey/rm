import { useEffect, useRef, useState } from "preact/hooks";
import { useLocation } from "preact-iso/router";

import { epochSecondsToUTC } from "../src/dates.ts";
import { GpsLinks } from "../src/files.tsx";
import { useFile } from "../src/use-file.ts";

export const ReadFile = () => {
  const { file, newer, older } = useFile();
  const location = useLocation();
  const [overlayVisible, setOverlayVisible] = useState(true);
  const pointerStart = useRef<{ x: number; y: number; id: number } | null>(
    null,
  );

  const fileId = file.value?.id;

  const isRtl = () =>
    getComputedStyle(document.documentElement).direction === "rtl";

  const navigate = (forward: boolean) => {
    const id = forward ? newer.value : older.value;
    if (id != null) location.route("/r/f/" + id);
  };

  const goToIndex = () => {
    const params = new URLSearchParams();
    if (fileId != null) params.set("f", String(fileId));
    const qs = params.toString();
    location.route("/r" + (qs ? "?" + qs : ""));
  };

  const toggleOverlay = () => setOverlayVisible((v) => !v);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Let the browser handle modified keys (Cmd+Left for history, etc).
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") return goToIndex();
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

  if (!file.value) return null;

  const pointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) return;

    const target = event.target as HTMLElement;
    if (target.closest("audio, video, a, button")) return;

    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };
  };

  const pointerUp = (event: PointerEvent) => {
    const start = pointerStart.current;
    if (!start || event.pointerId !== start.id) return;
    pointerStart.current = null;

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;

    if (isRtl() ? x < 0.2 : x > 0.8) return navigate(true);
    if (isRtl() ? x > 0.8 : x < 0.2) return navigate(false);
    toggleOverlay();
  };

  const pointerCancel = () => {
    pointerStart.current = null;
  };

  return (
    <div
      className="r-file-viewer"
      onPointerDown={pointerDown}
      onPointerUp={pointerUp}
      onPointerCancel={pointerCancel}
    >
      {file.value.content_type?.startsWith("image/") ? (
        <img src={"/2/bytes/" + file.value.id} alt={file.value.title ?? ""} />
      ) : file.value.content_type?.startsWith("audio/") ? (
        <audio controls src={"/2/bytes/" + file.value.id} />
      ) : file.value.content_type?.startsWith("video/") ? (
        <video controls src={"/2/bytes/" + file.value.id} />
      ) : (
        <a className="r-file-media" href={"/2/bytes/" + file.value.id}>
          Download {file.value.name ?? String(file.value.id)}
        </a>
      )}

      {overlayVisible && (
        <div className="r-file-overlay">
          <button className="danger" type="button" onClick={goToIndex}>
            X
          </button>{" "}
          {String(file.value.id).padStart(4, "0")}
          {file.value.title && " -- " + file.value.title}.{" "}
          {file.value.created != null && file.value.created >= 0n && (
            <>{epochSecondsToUTC(file.value.created)}. </>
          )}
          <GpsLinks {...file.value} />
        </div>
      )}
    </div>
  );
};
