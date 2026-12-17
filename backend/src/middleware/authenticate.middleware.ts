import type { RequestHandler } from "express";

import { authConfig } from "../config/auth.js";
import { AppError } from "../errors/app-error.js";

import {
  validateSession,
} from "../modules/auth/session-validation.service.js";

export const authenticate: RequestHandler =
  async (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    const token: unknown =
      req.cookies?.[authConfig.sessionCookieName];

    const identity = await validateSession(token);

    if (!identity) {
      next(
        new AppError({
          statusCode: 401,
          code: "AUTHENTICATION_REQUIRED",
          message: "Authentication is required.",
        }),
      );

      return;
    }

    res.locals.auth = identity;

    next();
  };