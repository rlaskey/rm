import { ArticleA } from "../src/article.tsx";
import { useReference } from "../src/use-reference.ts";

export const ReadReference = () => {
  const { articles, labeledURLs, reference, references } = useReference();
  const r = reference.value;

  return (
    r?.id && (
      <>
        <h1>{r.name}</h1>

        <ul>
          {labeledURLs.value.map((u) => (
            <li key={u.id}>
              <a href={u.id as string}>{new URL(u.id as string).host}</a>{" "}
              {u.label}
            </li>
          ))}
        </ul>

        {articles.value.length > 0 && (
          <>
            <hr />
            <h2>Related Articles</h2>

            <ul>
              {articles.value.map((a) => (
                <li key={a.id}>
                  <ArticleA prefix="/r/a/" a={a} />
                </li>
              ))}
            </ul>
          </>
        )}

        {references.value.length > 0 && (
          <>
            <hr />
            <h2>Related References</h2>

            <ul>
              {references.value.map((ref) => (
                <li key={ref.id}>
                  <a href={"/r/r/" + ref.id}>
                    #{String(ref.id).padStart(4, "0")}
                  </a>{" "}
                  {ref.name}
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    )
  );
};
