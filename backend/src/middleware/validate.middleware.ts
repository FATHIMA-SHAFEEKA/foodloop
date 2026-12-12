
import type { RequestHandler } from "express";

import type { ZodType } from "zod";

import { AppError } from "../errors/app-error.js";

import type {
  ValidationErrorDetail,
} from "../types/api.types.js";

type ValidationTarget =
  | "body"
  | "params"
  | "query";

export function validate(
  schema: ZodType,
  target: ValidationTarget = "body",
): RequestHandler {
  return (req, res, next): void => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const details: ValidationErrorDetail[] =
        result.error.issues.map((issue) => ({
          field:
            issue.path.map(String).join(".") ||
            target,
          message: "Invalid value.",
        }));

      next(
        new AppError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message:
            "The submitted information is invalid.",
          details,
        }),
      );

      return;
    }

    res.locals.validated ??= {};

    res.locals.validated[target] = result.data;

    next();
  };
}
