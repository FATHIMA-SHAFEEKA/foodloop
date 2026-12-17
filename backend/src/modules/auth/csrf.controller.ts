import type { RequestHandler } from "express";

import { authConfig } from "../../config/auth.js";
import { AppError } from "../../errors/app-error.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  isValidSessionToken,
} from "./session.service.js";

import {
  generateCsrfToken,
} from "./csrf.service.js";

export const csrfTokenController: RequestHandler =
  (req, res) => {
    getAuthenticatedUser(res);

    const sessionToken: unknown =
      req.cookies?.[authConfig.sessionCookieName];

    if (!isValidSessionToken(sessionToken)) {
      throw new AppError({
        statusCode: 401,
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      });
    }

    const csrfToken =
      generateCsrfToken(sessionToken);

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, {
      csrfToken,
    });
  };