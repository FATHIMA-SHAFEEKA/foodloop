
import { rateLimit } from "express-rate-limit";

import {
  sendError,
} from "../utils/api-response.js";

interface RateLimiterOptions {
  windowMs?: number;
  limit?: number;
}

export function createApiRateLimiter(
  options: RateLimiterOptions = {},
) {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,

    limit: options.limit ?? 300,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    handler: (_req, res): void => {
      sendError(
        res,
        429,
        "RATE_LIMIT_EXCEEDED",
        "Too many requests. Please try again later.",
      );
    },
  });
}

export const apiRateLimiter =
  createApiRateLimiter();
