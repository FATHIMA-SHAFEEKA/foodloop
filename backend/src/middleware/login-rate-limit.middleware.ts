import { createHash } from "node:crypto";

import {
  rateLimit,
  ipKeyGenerator,
} from "express-rate-limit";

import { authConfig } from
  "../config/auth.js";

import { sendError } from
  "../utils/api-response.js";

import { getValidatedData } from
  "../utils/validated-data.js";

import type { LoginInput } from
  "../modules/auth/auth.schemas.js";

import { createApiRateLimiter } from
  "./rate-limit.middleware.js";

export const loginClientRateLimiter =
  createApiRateLimiter({
    windowMs:
      authConfig.loginClientRateLimit.windowMs,

    limit:
      authConfig.loginClientRateLimit.limit,
  });

export const loginAccountRateLimiter =
  rateLimit({
    windowMs:
      authConfig.loginRateLimit.windowMs,

    limit:
      authConfig.loginRateLimit.limit,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    identifier: "login-account-client",

    skipSuccessfulRequests: true,

    requestWasSuccessful: (_req, res) =>
      res.statusCode !== 401,

    keyGenerator: (req, res): string => {
      const input =
        getValidatedData<LoginInput>(res);

      const clientAddress =
        req.ip ?? req.socket.remoteAddress;

      if (!clientAddress) {
        throw new Error(
          "Unable to identify login client.",
        );
      }

      const clientKey =
        ipKeyGenerator(clientAddress);

      return createHash("sha256")
        .update(
          JSON.stringify([
            input.email,
            clientKey,
          ]),
          "utf8",
        )
        .digest("hex");
    },

    handler: (_req, res): void => {
      res.setHeader(
        "Cache-Control",
        "no-store",
      );

      sendError(
        res,
        429,
        "RATE_LIMIT_EXCEEDED",
        "Too many requests. Please try again later.",
      );
    },
  });