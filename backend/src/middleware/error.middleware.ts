import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next
): void => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (typeof error === "object" && error !== null) {
    if ("type" in error && error.type === "entity.parse.failed") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "The request contains invalid JSON.",
        },
      });

      return;
    }

    if ("type" in error && error.type === "entity.too.large") {
      res.status(413).json({
        success: false,
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "The request payload is too large.",
        },
      });

      return;
    }
  }

  console.error("An unexpected API error occurred.");

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    },
  });
};