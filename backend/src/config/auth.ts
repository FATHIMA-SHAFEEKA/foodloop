import { env } from "./env.js";

const configuredOrigins =
  process.env.AUTH_ALLOWED_ORIGINS;

const defaultOrigins = env.isProduction
  ? []
  : [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ];

const allowedOrigins = configuredOrigins
  ? configuredOrigins
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : defaultOrigins;

if (allowedOrigins.length === 0) {
  throw new Error(
    "AUTH_ALLOWED_ORIGINS must contain a trusted application origin.",
  );
}

for (const origin of allowedOrigins) {
  const parsed = new URL(origin);

  if (
    parsed.origin !== origin ||
    !["http:", "https:"].includes(parsed.protocol) ||
    (env.isProduction && parsed.protocol !== "https:")
  ) {
    throw new Error(
      "Invalid authentication origin configuration.",
    );
  }
}

export const authConfig = Object.freeze({
  passwordMinLength: 15,
  passwordMaxLength: 128,

  passwordHash: Object.freeze({
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  }),

  sessionAbsoluteLifetimeMs:
    24 * 60 * 60 * 1000,

  sessionIdleLifetimeMs:
    2 * 60 * 60 * 1000,

  sessionCookieName: env.isProduction
    ? "__Host-foodloop_session"
    : "foodloop_session",

  secureCookies: env.isProduction,

  allowedOrigins: Object.freeze(allowedOrigins),

  registrationRateLimit: Object.freeze({
    windowMs: 60 * 60 * 1000,
    limit: 5,
  }),

  loginRateLimit: Object.freeze({
    windowMs: 15 * 60 * 1000,
    limit: 5,
  }),

  loginClientRateLimit: Object.freeze({
    windowMs: 15 * 60 * 1000,
    limit: 20,
  }),
});