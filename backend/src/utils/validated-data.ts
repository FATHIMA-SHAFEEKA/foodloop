
import type { Response } from "express";

type ValidationTarget =
  | "body"
  | "params"
  | "query";

export function getValidatedData<T>(
  res: Response,
  target: ValidationTarget = "body",
): T {
  const validated = res.locals.validated as
    | Partial<Record<ValidationTarget, unknown>>
    | undefined;

  if (
    !validated ||
    !Object.hasOwn(validated, target)
  ) {
    throw new Error(
      "Validated request data is unavailable.",
    );
  }

  return validated[target] as T;
}
