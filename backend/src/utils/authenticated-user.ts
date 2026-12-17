import type { Response } from "express";

import { AppError } from "../errors/app-error.js";

import type {
  AuthenticatedIdentity,
} from "../modules/auth/session-validation.service.js";

export function getAuthenticatedUser(
  res: Response,
): AuthenticatedIdentity {
  const identity = res.locals.auth as
    | AuthenticatedIdentity
    | undefined;

  if (!identity) {
    throw new AppError({
      statusCode: 401,
      code: "AUTHENTICATION_REQUIRED",
      message: "Authentication is required.",
    });
  }

  return identity;
}