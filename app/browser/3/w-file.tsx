import { useState } from "preact/hooks";
import { z } from "zod";

import { cborDecode } from "../../src/cbor-decode.ts";
import { cborRequestInit } from "../../src/cbor-encode.ts";

import { dbFile, formToZodObject, mapToZodObject } from "../src/data.ts";
import { epochSecondsToLocal, epochSecondsToUTC } from "../src/dates.ts";
import { Status, statusState } from "../src/status.tsx";
import { useFile } from "../src/use-file.ts";
import { GpsLinks } from "../src/files.tsx";
import { UploadFile } from "./w-file/upload-file.tsx";
import { SupportedMapsCBOR } from "../../src/cbor.ts";

const DisplayFile = (props: { file: z.infer<typeof dbFile> }) => {
  const [fillViewport, setFillViewport] = useState(false);

  if (!props.file.id) return null;

  return (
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
            onClick={() => setFillViewport((v) => !v)}
          />
        ) : props.file.content_type?.startsWith("audio/") ? (
          <audio controls src={"/2/bytes/" + props.file.id}></audio>
        ) : props.file.content_type?.startsWith("video/") ? (
          <video controls src={"/2/bytes/" + props.file.id}></video>
        ) : (
          <a href={"/2/bytes/" + props.file.id}>Download</a>
        )}
      </p>
    </>
  );
};

export const WriteFile = () => {
  const { file } = useFile("/3/file/");
  const [status, setStatus] = useState(statusState());

  if (!file.value?.id) return;

  const createdNull = (event: Event): void => {
    event.preventDefault();
    const current = file.value;
    if (!current) return;
    file.value = { ...current, created: null };
  };

  const createdMeow = (event: Event): void => {
    event.preventDefault();
    const current = file.value;
    if (!current) return;
    file.value = {
      ...current,
      created: BigInt(Math.floor(new Date().getTime() / 1000)),
    };
  };

  const submit = (event: Event) => {
    event.preventDefault();
    setStatus(statusState(""));
    const form = event.currentTarget as HTMLFormElement;
    const current = file.value;
    if (!current?.id) return;

    const sprI = formToZodObject(
      form,
      dbFile.pick({
        title: true,
        name: true,
        created: true,
        show_created: true,
        show_gps: true,
      }),
    );
    if (!sprI.success) return setStatus(statusState(sprI.error.message));

    fetch(
      "/3/file/meta/" + String(BigInt(current.id as number | bigint)),
      cborRequestInit(sprI.data),
    )
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.text()) || "Save failed.");
        const spr = mapToZodObject(
          cborDecode(await res.bytes()) as SupportedMapsCBOR,
          dbFile,
        );
        if (!spr.success) throw new Error(spr.error.message);
        file.value = spr.data;
        setStatus(statusState("Saved."));
      })
      .catch((e: Error) => {
        setStatus(statusState(String(e.message || e), "error"));
      });
  };

  return (
    <>
      <DisplayFile file={file.value} />
      <form onSubmit={submit}>
        <label>
          Title
          <input
            type="text"
            name="title"
            defaultValue={file.value.title ?? ""}
          />
        </label>

        <label>
          Name
          <input type="text" name="name" defaultValue={file.value.name ?? ""} />
        </label>

        <div>
          Created{" "}
          <select
            className="inline"
            name="show_created"
            value={String(file.value.show_created ?? "")}
          >
            <option value="">Show?</option>
            <option value="0">Hidden</option>
            <option value="1">Shown</option>
          </select>{" "}
          {file.value.created != null ? (
            <>
              <button type="button" className="danger" onClick={createdNull}>
                Clear
              </button>
              {epochSecondsToUTC(file.value.created)} UTC
              <input
                type="datetime-local"
                name="created"
                defaultValue={epochSecondsToLocal(file.value.created)}
              />
            </>
          ) : (
            <>
              <button type="button" onClick={createdMeow}>
                Set
              </button>
              <input type="text" name="created" value="" readOnly />
            </>
          )}
        </div>

        <div>
          GPS{" "}
          <select
            className="inline"
            name="show_gps"
            value={String(file.value.show_gps ?? "")}
          >
            <option value="">Show?</option>
            <option value="0">Hidden</option>
            <option value="1">Shown</option>
          </select>{" "}
          <GpsLinks {...file.value} />
        </div>

        <Status {...status} />
        <p>
          <button type="submit">Save</button>
        </p>
      </form>

      <hr />

      <UploadFile id={file.value.id as bigint} />
    </>
  );
};
