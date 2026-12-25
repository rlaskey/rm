import { DraftArticles, PublishedArticles } from "../src/article.tsx";
import { Files } from "../src/files.tsx";
import { References } from "../src/references.tsx";
import { useIndex } from "../src/use-index.ts";

export const ReadIndex = () => {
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
        prefix="/r/f/"
        files={files.value}
        backFile={backFile.value}
        location={location}
      />

      <hr />

      <DraftArticles
        prefix="/r/a/"
        drafts={drafts.value}
        backDraft={backDraft.value}
        location={location}
      />
      <PublishedArticles
        prefix="/r/a/"
        published={published.value}
        backPublished={backPublished.value}
        location={location}
      />

      <hr />

      <References
        prefix="/r/r/"
        references={references.value}
        backReference={backReference.value}
        location={location}
      />
    </>
  );
};
