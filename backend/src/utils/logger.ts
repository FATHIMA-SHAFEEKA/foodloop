import pino from "pino";

import { env } from "../config/env.js";

export const logger = pino({
  level: env.isTest ? "silent" : env.logLevel,

  base: {
    service: "foodloop-api",
    environment: env.nodeEnv,
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  redact: {
    paths: [
      "password",
      "passwordHash",
      "token",
      "tokenHash",
      "sessionToken",
      "csrfToken",
      "authorization",
      "cookie",

      "headers.authorization",
      "headers.cookie",
      'headers["x-csrf-token"]',
      'headers["set-cookie"]',

      "req.headers.authorization",
      "req.headers.cookie",
      'req.headers["x-csrf-token"]',

      "req.body.password",
      "req.body.passwordHash",
      "req.body.token",
      "req.body.tokenHash",
      "req.body.sessionToken",
      "req.body.csrfToken",

      'res.headers["set-cookie"]',
    ],

    censor: "[REDACTED]",
  },
});
