import express, { type RequestHandler } from "express";
import { statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

export function createFrontendHosting(
  directory: string,
): RequestHandler {
  const root = resolve(directory);
  const indexPath = join(root, "index.html");

  if (!statSync(indexPath).isFile()) {
    throw new Error("Frontend production build is unavailable.");
  }

  const serveStatic = express.static(root, {
    index: false,
    redirect: false,
    dotfiles: "deny",
    fallthrough: true,
  });

  return (req, res, next) => {
    const path = req.path;

    if (
      !["GET", "HEAD"].includes(req.method) ||
      /^\/api(?:\/|$)/i.test(path)
    ) {
      next();
      return;
    }

    serveStatic(req, res, (error?: unknown) => {
      if (error) {
        next(error);
        return;
      }

      const acceptsHtml =
        req.get("accept")?.includes("text/html") &&
        req.accepts("html");

      const isAsset =
        /^\/assets(?:\/|$)/i.test(path) ||
        extname(path) !== "" ||
        path.split("/").some(
          (segment) => segment.startsWith("."),
        );

      if (!acceptsHtml || isAsset) {
        next();
        return;
      }

      res.setHeader("Cache-Control", "no-cache");

      res.sendFile(indexPath, (sendError) => {
        if (sendError) {
          next(sendError);
        }
      });
    });
  };
}
