import type { ApiError } from "../../../services/api-error";

export function isDefinitiveRejection(error: ApiError): boolean {
  return (
    error.kind === "validation" ||
    error.kind === "authentication" ||
    error.kind === "authorization" ||
    error.kind === "not-found" ||
    error.kind === "rate-limit"
  );
}
