
import type { RequestHandler } from "express";

import { logger } from "../utils/logger.js";

export const requestLoggerMiddleware: RequestHandler = (
  req,
  res,
  next,
): void => {
  const startedAt = process.hrtime.bigint();

  let logged = false;

  function logRequest(aborted: boolean): void {
    if (logged) {
      return;
    }

    logged = true;

    const durationMs =
      Number(process.hrtime.bigint() - startedAt) /
      1_000_000;

    const metadata = {
      requestId: res.locals.requestId,
      method: req.method,
      statusCode: aborted ? undefined : res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      aborted,
    };

    if (aborted || res.statusCode >= 500) {
      logger.error(metadata, "HTTP request failed");
      return;
    }

    if (res.statusCode >= 400) {
      logger.warn(metadata, "HTTP request rejected");
      return;
    }

    logger.info(metadata, "HTTP request completed");
  }

  res.once("finish", () => {
    logRequest(false);
  });

  res.once("close", () => {
    if (!res.writableFinished) {
      logRequest(true);
    }
  });

  next();
};
