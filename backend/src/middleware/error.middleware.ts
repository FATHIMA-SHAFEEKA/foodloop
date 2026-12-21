
import type { ErrorRequestHandler } from "express";

import { AppError } from "../errors/app-error.js";
import { sendError } from "../utils/api-response.js";
import { logger } from "../utils/logger.js";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
): void => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error(
        {
          requestId: res.locals.requestId,
          errorCode: error.code,
          statusCode: error.statusCode,
        },
        "Application server error",
      );
    }

    sendError(
      res,
      error.statusCode,
      error.code,
      error.statusCode >= 500
        ? error.statusCode === 503
          ? "The service is temporarily unavailable."
          : "An unexpected error occurred."
        : error.message,
      error.statusCode >= 500
        ? undefined
        : error.details,
    );

    return;
  }

  if (typeof error === "object" && error !== null) {
    if ("type" in error) {
      switch (error.type) {
        case "entity.parse.failed":
          sendError(
            res,
            400,
            "VALIDATION_ERROR",
            "The request contains invalid JSON.",
          );
          return;

        case "entity.too.large":
          sendError(
            res,
            413,
            "PAYLOAD_TOO_LARGE",
            "The request payload is too large.",
          );
          return;

        case "encoding.unsupported":
        case "charset.unsupported":
          sendError(
            res,
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "The request media type is unsupported.",
          );
          return;

        case "request.aborted":
        case "request.size.invalid":
          sendError(
            res,
            400,
            "VALIDATION_ERROR",
            "The request could not be processed.",
          );
          return;
      }
    }
  }

  logger.error(
    {
      requestId: res.locals.requestId,
      statusCode: 500,
      errorCode: "INTERNAL_ERROR",
      exceptionName:
        error instanceof Error
          ? error.name
          : "UnknownError",
      exceptionCode:
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string" &&
        /^[A-Z0-9_]{1,80}$/.test(error.code)
          ? error.code
          : undefined,
    },
    "Unexpected API error",
  );

  sendError(
    res,
    500,
    "INTERNAL_ERROR",
    "An unexpected error occurred.",
  );
};
