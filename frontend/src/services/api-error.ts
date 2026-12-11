
import axios from "axios";

export type ApiErrorKind =
  | "validation"
  | "authentication"
  | "authorization"
  | "not-found"
  | "conflict"
  | "rate-limit"
  | "network"
  | "timeout"
  | "cancelled"
  | "server"
  | "unexpected";

interface ApiErrorOptions {
  kind: ApiErrorKind;
  code: string;
  message: string;
  status?: number;
  details?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly code: string;
  readonly status?: number;
  readonly details?: unknown;

  constructor(options: ApiErrorOptions) {
    super(options.message);

    this.name = "ApiError";
    this.kind = options.kind;
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

function getErrorKind(status: number): ApiErrorKind {
  switch (status) {
    case 400:
    case 422:
      return "validation";

    case 401:
      return "authentication";

    case 403:
      return "authorization";

    case 404:
      return "not-found";

    case 409:
      return "conflict";

    case 429:
      return "rate-limit";

    default:
      return status >= 500
        ? "server"
        : "unexpected";
  }
}

function getSafeMessage(status: number): string {
  switch (status) {
    case 400:
    case 422:
      return "Please check the information you entered.";

    case 401:
      return "Please sign in to continue.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource could not be found.";

    case 409:
      return "This action conflicts with the current resource state.";

    case 429:
      return "Too many requests. Please try again later.";

    default:
      return status >= 500
        ? "Something went wrong on our side. Please try again."
        : "The request could not be completed.";
  }
}

function readErrorCode(data: unknown): string | undefined {
  if (
    typeof data !== "object" ||
    data === null ||
    !("error" in data)
  ) {
    return undefined;
  }

  const error = data.error;

  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    typeof error.code !== "string"
  ) {
    return undefined;
  }

  return /^[A-Z0-9_]{1,80}$/.test(error.code)
    ? error.code
    : undefined;
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new ApiError({
      kind: "cancelled",
      code: "REQUEST_CANCELLED",
      message: "The request was cancelled.",
    });
  }

  if (axios.isAxiosError(error)) {
    if (
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    ) {
      return new ApiError({
        kind: "timeout",
        code: "REQUEST_TIMEOUT",
        message: "The request timed out. Please try again.",
      });
    }

    if (!error.response) {
      return new ApiError({
        kind: "network",
        code: "NETWORK_ERROR",
        message: "Unable to connect. Please check your connection.",
      });
    }

    const status = error.response.status;

    return new ApiError({
      kind: getErrorKind(status),
      code:
        readErrorCode(error.response.data) ??
        `HTTP_${status}`,
      message: getSafeMessage(status),
      status,
    });
  }

  return new ApiError({
    kind: "unexpected",
    code: "UNEXPECTED_ERROR",
    message: "An unexpected error occurred.",
  });
}
