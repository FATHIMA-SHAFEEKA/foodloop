import { Router } from "express";

import {
  createApiRateLimiter,
} from "../../middleware/rate-limit.middleware.js";

import {
  requireTrustedOrigin,
} from "../../middleware/origin.middleware.js";

import {
  requireJson,
} from "../../middleware/content-type.middleware.js";

import {
  authenticate,
} from "../../middleware/authenticate.middleware.js";

import {
  authorize,
} from "../../middleware/authorize.middleware.js";

import {
  requireCsrf,
} from "../../middleware/csrf.middleware.js";

import {
  validate,
} from "../../middleware/validate.middleware.js";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  getValidatedData,
} from "../../utils/validated-data.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import {
  clearSessionCookie,
} from "./session-cookie.js";

import {
  resendVerificationSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  type VerifyEmailInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ChangePasswordInput,
} from "./account-security.schemas.js";

import {
  requestEmailVerification,
  verifyAccountEmail,
  requestPasswordRecovery,
  resetAccountPassword,
  changeAccountPassword,
} from "./account-security.service.js";

const router = Router();

const recoveryLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
});

const resendLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
});

const verificationLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

const resetLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
});

const changeLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
});

router.use(
  [
    "/resend-verification",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/change-password",
  ],
  (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  },
);

router.post(
  "/resend-verification",
  resendLimiter,
  requireTrustedOrigin,
  authenticate,
  authorize("DONOR", "RECEIVER"),
  requireCsrf,
  requireJson,
  validate(resendVerificationSchema),

  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const result = await requestEmailVerification(
      identity.userId,
    );

    sendSuccess(res, result);
  },
);

router.post(
  "/verify-email",
  verificationLimiter,
  requireTrustedOrigin,
  requireJson,
  validate(verifyEmailSchema),

  async (_req, res) => {
    const input =
      getValidatedData<VerifyEmailInput>(res);

    const result = await verifyAccountEmail(
      input.token,
    );

    sendSuccess(res, result);
  },
);

router.post(
  "/forgot-password",
  recoveryLimiter,
  requireTrustedOrigin,
  requireJson,
  validate(forgotPasswordSchema),

  async (_req, res) => {
    const input =
      getValidatedData<ForgotPasswordInput>(res);

    const result = await requestPasswordRecovery(
      input.email,
    );

    sendSuccess(res, result);
  },
);

router.post(
  "/reset-password",
  resetLimiter,
  requireTrustedOrigin,
  requireJson,
  validate(resetPasswordSchema),

  async (_req, res) => {
    const input =
      getValidatedData<ResetPasswordInput>(res);

    const result = await resetAccountPassword(
      input.token,
      input.newPassword,
    );

    clearSessionCookie(res);

    sendSuccess(res, result);
  },
);

router.post(
  "/change-password",
  changeLimiter,
  requireTrustedOrigin,
  authenticate,
  authorize("DONOR", "RECEIVER"),
  requireCsrf,
  requireJson,
  validate(changePasswordSchema),

  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const input =
      getValidatedData<ChangePasswordInput>(res);

    const result = await changeAccountPassword(
      identity.userId,
      identity.sessionId,
      input.currentPassword,
      input.newPassword,
    );

    clearSessionCookie(res);

    sendSuccess(res, result);
  },
);

export default router;