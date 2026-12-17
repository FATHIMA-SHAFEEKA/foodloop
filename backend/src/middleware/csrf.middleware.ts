import type { RequestHandler } from "express";

import { authConfig } from "../config/auth.js";
import { AppError } from "../errors/app-error.js";

import {
  getAuthenticatedUser,
} from "../utils/authenticated-user.js";

import {
  verifyCsrfToken,
} from "../modules/auth/csrf.service.js";

export const requireCsrf: RequestHandler =
  (req, res, next) => {
    getAuthenticatedUser(res);

    const sessionToken: unknown =
      req.cookies?.[authConfig.sessionCookieName];

    const submittedToken =
      req.get("X-CSRF-Token");

    if (
      !verifyCsrfToken(
        sessionToken,
        submittedToken,
      )
    ) {
      next(
        new AppError({
          statusCode: 403,
          code: "FORBIDDEN",
          message: "CSRF validation failed.",
        }),
      );

      return;
    }

    next();
  };