import { useLocation } from "preact-iso/router";

import { DisplayFile, GpsLinks } from "../src/files.tsx";
import { useFile } from "../src/use-file.ts";

export const ReadFile = () => {
  const { file, newer, older } = useFile();
  if (!file.value) return null;

  const location = useLocation();

  return (
    <>
      <DisplayFile
        file={file.value}
        newer={newer.value}
        older={older.value}
        onNavigate={(id) => location.route("/r/f/" + id)}
      />

      <GpsLinks {...file.value} />
    </>
  );
};
