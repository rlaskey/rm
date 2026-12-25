import { useLocation } from "preact-iso/router";

import { DisplayFile, GpsLinks } from "../src/files.tsx";
import { useFile } from "../src/use-file.ts";

export const ReadFile = () => {
  const { file, newer, older } = useFile();
  const location = useLocation();
  const f = file.value;

  return (
    f?.id && (
      <>
        <DisplayFile
          file={f}
          newer={newer.value}
          older={older.value}
          onNavigate={(id) => location.route("/r/f/" + id)}
        />
        <GpsLinks {...f} />
      </>
    )
  );
};
