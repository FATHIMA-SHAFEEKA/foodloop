import { ROUTES } from "../../../app/route-paths";

import {
  normalizeApiError,
} from "../../../services/api-error";

export function getPasswordChangeError(
  error: unknown,
): string {
  const failure = normalizeApiError(error);

  if (failure.status === 429) {
    return "Too many password change requests. Please try again later.";
  }

  if (failure.status === 401) {
    return "Your current password or sign-in session was not accepted. Check your current password or sign in again.";
  }

  if (failure.status === 403) {
    return "Your request could not be authorized. Refresh the page or sign in again before retrying.";
  }

  if (
    failure.status === 400 ||
    failure.status === 422
  ) {
    return "Please check your password information and try again.";
  }

  return "Unable to confirm the password change. If the request may have completed, sign out and try signing in with your new password. You can use password recovery if necessary.";
}

export function hasPasswordChangeNotice(
  search: string,
): boolean {
  return new URLSearchParams(search).get(
    "passwordChanged",
  ) === "1";
}

export function redirectAfterPasswordChange(): void {
  window.location.replace(
    `${ROUTES.LOGIN}?passwordChanged=1`,
  );
}
