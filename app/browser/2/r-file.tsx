import { useLocation } from "preact-iso/router";

import { DisplayFile, GpsLinks } from "../src/files.tsx";
import { useFile } from "../src/use-file.ts";

export const ReadFile = () => {
  const { file, newer, older } = useFile();
  const location = useLocation();

  return (
    file?.id && (
      <>
        <DisplayFile
          file={file}
          newer={newer}
          older={older}
          onNavigate={(id) => location.route("/r/f/" + id)}
        />
        <GpsLinks {...file} />
      </>
    )
  );
};
