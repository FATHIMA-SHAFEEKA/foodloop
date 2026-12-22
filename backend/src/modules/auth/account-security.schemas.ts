import { z } from "zod";

import { authConfig } from "../../config/auth.js";

import {
  normalizedEmailSchema,
} from "./auth.schemas.js";

const tokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/);

const newPasswordSchema = z
  .string()
  .min(authConfig.passwordMinLength)
  .max(authConfig.passwordMaxLength);

export const resendVerificationSchema =
  z.strictObject({});

export const verifyEmailSchema = z.strictObject({
  token: tokenSchema,
});

export const forgotPasswordSchema = z.strictObject({
  email: normalizedEmailSchema,
});

export const resetPasswordSchema = z.strictObject({
  token: tokenSchema,
  newPassword: newPasswordSchema,
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z
    .string()
    .min(1)
    .max(authConfig.passwordMaxLength),

  newPassword: newPasswordSchema,
}).refine(
  (input) => input.currentPassword !== input.newPassword,
  {
    path: ["newPassword"],
    message: "Choose a different password.",
  },
);

export type VerifyEmailInput =
  z.infer<typeof verifyEmailSchema>;

export type ForgotPasswordInput =
  z.infer<typeof forgotPasswordSchema>;

export type ResetPasswordInput =
  z.infer<typeof resetPasswordSchema>;

export type ChangePasswordInput =
  z.infer<typeof changePasswordSchema>;