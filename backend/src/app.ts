
import express from "express";
import helmet from "helmet";

import { env } from "./config/env.js";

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

app.set("trust proxy", false);

// Request correlation and logging
app.use(requestIdMiddleware);

app.use(requestLoggerMiddleware);

// HTTP security headers
app.use(
  helmet({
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

// Versioned API routes
app.use("/api/v1", apiRouter);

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
