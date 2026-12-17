import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import {
  isValidSessionToken,
} from "./session.service.js";

const CSRF_CONTEXT = "foodloop:csrf:v1";

export function generateCsrfToken(
  sessionToken: string,
): string {
  if (!isValidSessionToken(sessionToken)) {
    throw new Error("Invalid session token.");
  }

  return createHmac(
    "sha256",
    Buffer.from(sessionToken, "base64url"),
  )
    .update(CSRF_CONTEXT, "utf8")
    .digest("hex");
}

export function verifyCsrfToken(
  sessionToken: unknown,
  submittedToken: unknown,
): boolean {
  if (!isValidSessionToken(sessionToken)) {
    return false;
  }

  if (
    typeof submittedToken !== "string" ||
    !/^[a-f0-9]{64}$/.test(submittedToken)
  ) {
    return false;
  }

  const expectedToken =
    generateCsrfToken(sessionToken);

  return timingSafeEqual(
    Buffer.from(expectedToken, "hex"),
    Buffer.from(submittedToken, "hex"),
  );
}