
import type { RequestHandler } from "express";

import { AppError } from "../errors/app-error.js";

export const requireJson: RequestHandler = (
  req,
  _res,
  next,
): void => {
  if (!req.is("application/json")) {
    next(
      new AppError({
        statusCode: 415,
        code: "UNSUPPORTED_MEDIA_TYPE",
        message:
          "Content-Type must be application/json.",
      }),
    );

    return;
  }

  next();
};
