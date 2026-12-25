import { DraftArticles, PublishedArticles } from "../src/article.tsx";
import { Files } from "../src/files.tsx";
import { References } from "../src/references.tsx";
import { useIndex } from "../src/use-index.ts";

import { UploadFiles } from "./w-index/upload-files.tsx";

export const WriteIndex = () => {
  const {
    files,
    backFile,
    drafts,
    backDraft,
    published,
    backPublished,
    references,
    backReference,
    location,
  } = useIndex();

  return (
    <>
      <Files
        prefix="/w/f/"
        files={files.value}
        backFile={backFile.value}
        location={location}
      />
      <UploadFiles />

      <hr />

      <DraftArticles
        prefix="/w/a/"
        drafts={drafts.value}
        backDraft={backDraft.value}
        location={location}
      />
      <PublishedArticles
        prefix="/w/a/"
        published={published.value}
        backPublished={backPublished.value}
        location={location}
      />

      <p>
        <a href="/w/a">Create an Article</a>.
      </p>

      <hr />

      <References
        prefix="/w/r/"
        references={references.value}
        backReference={backReference.value}
        location={location}
      />
      <p>
        <a href="/w/r">Create a Reference</a>.
      </p>
    </>
  );
};
