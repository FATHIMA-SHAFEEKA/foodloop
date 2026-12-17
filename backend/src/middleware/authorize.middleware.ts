import type { RequestHandler } from "express";

import { AppError } from "../errors/app-error.js";

import {
  getAuthenticatedUser,
} from "../utils/authenticated-user.js";

import type {
  AuthenticatedIdentity,
} from "../modules/auth/session-validation.service.js";

type AccountRole =
  AuthenticatedIdentity["role"];

export function authorize(
  ...allowedRoles: AccountRole[]
): RequestHandler {
  return (_req, res, next) => {
    const identity = getAuthenticatedUser(res);

    if (!allowedRoles.includes(identity.role)) {
     next(
        new AppError({
            statusCode: 403,
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action.",
        }),
     );

      return;
    }

    next();
  };
}