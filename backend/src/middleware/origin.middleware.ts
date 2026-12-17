import type { RequestHandler } from "express";

import { authConfig } from "../config/auth.js";
import { AppError } from "../errors/app-error.js";

export const requireTrustedOrigin: RequestHandler = (
  req,
  _res,
  next,
): void => {
  const origin = req.get("Origin");

  if (
    !origin ||
    !authConfig.allowedOrigins.includes(origin)
  ) {
    next(
      new AppError({
        statusCode: 403,
        code: "FORBIDDEN",
        message: "The request origin is not permitted.",
      }),
    );

    return;
  }

  next();
};