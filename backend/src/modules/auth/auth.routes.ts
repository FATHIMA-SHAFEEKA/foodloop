import { Router } from "express";
import accountSecurityRouter from "./account-security.routes.js";

import { authConfig } from
  "../../config/auth.js";

import { createApiRateLimiter } from
  "../../middleware/rate-limit.middleware.js";

import {
  loginClientRateLimiter,
  loginAccountRateLimiter,
} from "../../middleware/login-rate-limit.middleware.js";

import { requireTrustedOrigin } from
  "../../middleware/origin.middleware.js";

import { requireJson } from
  "../../middleware/content-type.middleware.js";

import { validate } from
  "../../middleware/validate.middleware.js";

import { authenticate } from
  "../../middleware/authenticate.middleware.js";

import { authorize } from
  "../../middleware/authorize.middleware.js";

import {
  registerSchema,
  loginSchema,
} from "./auth.schemas.js";

import {
  registerController,
  loginController,
} from "./auth.controller.js";

import {
  currentAccountController,
} from "./current-account.controller.js";

import {
  csrfTokenController,
} from "./csrf.controller.js";

import {
  logoutController,
} from "./logout.controller.js";

const router = Router();

router.use(accountSecurityRouter);

const registrationRateLimiter =
  createApiRateLimiter({
    windowMs:
      authConfig.registrationRateLimit.windowMs,

    limit:
      authConfig.registrationRateLimit.limit,
  });

router.post(
  "/register",
  registrationRateLimiter,
  requireTrustedOrigin,
  requireJson,
  validate(registerSchema),
  registerController,
);

router.post(
  "/login",
  loginClientRateLimiter,
  requireTrustedOrigin,
  requireJson,
  validate(loginSchema),
  loginAccountRateLimiter,
  loginController,
);

router.get(
  "/me",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  currentAccountController,
);

router.get(
  "/csrf-token",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  csrfTokenController,
);

router.post(
  "/logout",
  requireTrustedOrigin,
  logoutController,
);

export default router;