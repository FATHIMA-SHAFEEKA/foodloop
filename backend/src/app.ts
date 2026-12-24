import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import {
  createFrontendHosting,
} from "./middleware/frontend-hosting.middleware.js";

import { env } from "./config/env.js";
import { readTrustedProxyAddresses } from "./config/release.js";

import apiRouter from "./routes/index.js";

import {
  requestIdMiddleware,
} from "./middleware/request-id.middleware.js";

import {
  requestLoggerMiddleware,
} from "./middleware/request-logger.middleware.js";

import {
  apiRateLimiter,
} from "./middleware/rate-limit.middleware.js";

import {
  errorHandler,
} from "./middleware/error.middleware.js";

import {
  sendError,
} from "./utils/api-response.js";

const app = express();

app.disable("x-powered-by");

app.set(
  "trust proxy",
  env.isProduction
    ? readTrustedProxyAddresses(process.env)
    : false,
);

// Request correlation and logging
app.use(requestIdMiddleware);

app.use(requestLoggerMiddleware);

// Prevent caching of versioned API responses
app.use("/api/v1", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// HTTP security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "blob:"],
      },
    },
    strictTransportSecurity: env.isProduction
      ? {
          maxAge: 31536000,
          includeSubDomains: true,
        }
      : false,
  }),
);

// Baseline API rate limiting
app.use("/api/v1", apiRateLimiter);

// Request body parsing
app.use(
  express.json({
    limit: "1mb",
    strict: true,
  }),
);

// Authentication cookie parsing
app.use(cookieParser());

// Versioned API routes
app.use("/api/v1", apiRouter);

// Serve the compiled frontend only when explicitly configured.
const frontendDirectory =
  process.env.FRONTEND_DIST_DIRECTORY;

if (frontendDirectory) {
  app.use(createFrontendHosting(frontendDirectory));
}

// Unknown endpoints
app.use((_req, res): void => {
  sendError(
    res,
    404,
    "RESOURCE_NOT_FOUND",
    "The requested resource was not found.",
  );
});

// Centralized error handling
app.use(errorHandler);

export default app;
