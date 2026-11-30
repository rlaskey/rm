import { compose, Middleware } from "../../src/framework.ts";

import { insertArticle, updateArticle } from "./article.ts";
import { doBackup } from "./backup.ts";
import {
  getFile,
  insertFile,
  updateFileBytes,
  updateFileMeta,
} from "./file.ts";
import {
  articlePair,
  articlePairDelete,
  articleReference,
  articleReferenceDelete,
  referencePair,
  referencePairDelete,
} from "./links.ts";
import { insertReference, updateReference } from "./reference.ts";
import { postURL } from "./url.ts";
import { w } from "./w.tsx";

const block: Middleware = async (ctx, next) => {
  if (ctx.state.user?.get("write")) await next();
};

const router: Middleware = async (ctx, next) => {
  if (ctx.req.method === "GET") {
    if (ctx.url.pathname.startsWith("/w")) return await w(ctx, next);

    if (ctx.url.pathname.startsWith("/3/file/")) {
      return await getFile(ctx, next);
    }

    if (ctx.url.pathname === "/3/backup") {
      return await doBackup(ctx, next);
    }
  } else if (ctx.req.method === "POST") {
    if (ctx.url.pathname === "/3/article") {
      return await insertArticle(ctx, next);
    }
    if (ctx.url.pathname === "/3/reference") {
      return await insertReference(ctx, next);
    }
    if (ctx.url.pathname === "/3/url") {
      return await postURL(ctx, next);
    }
    if (ctx.url.pathname === "/3/file") {
      return await insertFile(ctx, next);
    }

    if (ctx.url.pathname == "/3/articleReference") {
      return articleReference(ctx, next);
    }
    if (ctx.url.pathname == "/3/referencePair") {
      return referencePair(ctx, next);
    }
    if (ctx.url.pathname == "/3/articlePair") {
      return articlePair(ctx, next);
    }

    if (ctx.url.pathname.startsWith("/3/file/meta/")) {
      return await updateFileMeta(ctx, next);
    }
    if (ctx.url.pathname.startsWith("/3/article/")) {
      return await updateArticle(ctx, next);
    }
    if (ctx.url.pathname.startsWith("/3/reference/")) {
      return await updateReference(ctx, next);
    }
  } else if (ctx.req.method === "PUT") {
    if (ctx.url.pathname.startsWith("/3/file/bytes/")) {
      return await updateFileBytes(ctx, next);
    }
  } else if (ctx.req.method === "DELETE") {
    if (ctx.url.pathname == "/3/articleReference") {
      return articleReferenceDelete(ctx, next);
    }
    if (ctx.url.pathname == "/3/referencePair") {
      return referencePairDelete(ctx, next);
    }
    if (ctx.url.pathname == "/3/articlePair") {
      return articlePairDelete(ctx, next);
    }
  }

  await next();
};

export const layer3: Middleware = async (ctx, _) => {
  await compose([block, router])(ctx);
};
