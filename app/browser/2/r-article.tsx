import { ArticleA } from "../src/article.tsx";
import { epochSecondsToLocal } from "../src/dates.ts";
import { useArticle } from "../src/use-article.ts";

export const ReadArticle = () => {
  const { article, references, articles } = useArticle();
  if (!article.value) return null;
  const a = article.value;

  return (
    <>
      <h1>{a.title || "Article #" + String(a.id).padStart(4, "0")}</h1>
      <h2>
        {epochSecondsToLocal(a.published || 0n).replace("T", " ") || "DRAFT"}
      </h2>

      <pre>{a.words}</pre>

      {references.value.length > 0 && (
        <>
          <hr />
          <h2>Related References</h2>
          <ul>
            {references.value.map((r) => (
              <li key={r.id}>
                <a href={"/r/r/" + r.id}>#{String(r.id).padStart(4, "0")}</a>{" "}
                {r.name}
              </li>
            ))}
          </ul>
        </>
      )}

      {articles.value.length > 0 && (
        <>
          <hr />
          <h2>Related Articles</h2>
          <ul>
            {articles.value.map((item) => (
              <li key={item.id}>
                <ArticleA prefix="/r/a/" a={item} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
};
