import {
  normalizeApiError,
} from "../../../services/api-error";

type AuthFormOperation =
  | "login"
  | "register";

export function getAuthFormError(
  error: unknown,
  operation: AuthFormOperation,
): string {
  const apiError = normalizeApiError(error);

  if (
    apiError.code ===
    "AUTH_OPERATION_IN_PROGRESS"
  ) {
    return "Please wait for the current operation.";
  }

  if (
    operation === "login" &&
    apiError.code === "INVALID_CREDENTIALS"
  ) {
    return "The email or password is incorrect.";
  }

  if (
    operation === "register" &&
    apiError.kind === "conflict"
  ) {
    return (
      "Unable to create an account with this email. " +
      "Try signing in or use another email address."
    );
  }

  switch (apiError.kind) {
    case "validation":
      return "Please check the information you entered.";

    case "authentication":
      return "Unable to verify your session. Please try again.";

    case "authorization":
      return "This request could not be authorized. Refresh the page and try again.";

    case "rate-limit":
      return "Too many attempts. Please wait before trying again.";

    case "network":
      return "Unable to connect. Check your internet connection.";

    case "timeout":
      return "The request timed out. Please try again.";

    case "cancelled":
      return "The request was cancelled.";

    case "server":
      return "Something went wrong on our side. Please try again later.";

    default:
      return "Unable to complete your request. Please try again.";
  }
}