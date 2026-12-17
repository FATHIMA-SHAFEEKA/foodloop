import type {
  CookieOptions,
  Response,
} from "express";

import { authConfig } from
  "../../config/auth.js";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: authConfig.secureCookies,
  sameSite: "lax",
  path: "/",
};

export function setSessionCookie(
  res: Response,
  token: string,
  expiresAt: Date,
): void {
  res.cookie(
    authConfig.sessionCookieName,
    token,
    {
      ...cookieOptions,
      expires: expiresAt,
    },
  );
}

export function clearSessionCookie(
  res: Response,
): void {
  res.clearCookie(
    authConfig.sessionCookieName,
    cookieOptions,
  );
}