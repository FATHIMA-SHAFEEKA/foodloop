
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
      "sessionToken",
      "csrfToken",
      "authorization",
      "cookie",
      "headers.authorization",
      "headers.cookie",
      "req.headers.authorization",
      "req.headers.cookie",
      "req.body.password",
      "req.body.token",
      "res.headers.set-cookie",
    ],
    censor: "[REDACTED]",
  },
});
