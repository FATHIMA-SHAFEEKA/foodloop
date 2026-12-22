import type { EmailMessage } from "./email.service.js";

function buildAccountLink(
  origin: string,
  path: string,
  token: string,
): string {
  const url = new URL(path, origin);

  // Fragments avoid sending tokens in initial HTTP requests.
  url.hash = new URLSearchParams({ token }).toString();

  return url.toString();
}

export function buildVerificationEmail(
  email: string,
  token: string,
  origin: string,
): EmailMessage {
  const link = buildAccountLink(
    origin,
    "/verify-email",
    token,
  );

  return {
    to: email,
    subject: "Verify your FoodLoop email address",
    text: [
      "Welcome to FoodLoop.",
      "",
      "Verify your email address using the link below:",
      link,
      "",
      "This link expires after 24 hours.",
      "",
      "If you did not request this email, you can ignore it.",
      "",
      "FoodLoop",
    ].join("\n"),
  };
}

export function buildPasswordResetEmail(
  email: string,
  token: string,
  origin: string,
): EmailMessage {
  const link = buildAccountLink(
    origin,
    "/reset-password",
    token,
  );

  return {
    to: email,
    subject: "Reset your FoodLoop password",
    text: [
      "A password reset was requested for your FoodLoop account.",
      "",
      "Use the link below to choose a new password:",
      link,
      "",
      "This link expires after 30 minutes.",
      "",
      "If you did not request a password reset, ignore this email.",
      "Your password will remain unchanged.",
      "",
      "FoodLoop",
    ].join("\n"),
  };
}

export function buildPasswordChangedEmail(
  email: string,
): EmailMessage {
  return {
    to: email,
    subject: "Your FoodLoop password was changed",
    text: [
      "Your FoodLoop account password has been changed.",
      "",
      "Existing sessions have been revoked for security.",
      "",
      "If you did not make this change, use account recovery",
      "and contact the application administrator.",
      "",
      "FoodLoop",
    ].join("\n"),
  };
}