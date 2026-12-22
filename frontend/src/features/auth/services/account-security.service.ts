import { z } from "zod";

import { apiClient } from "../../../services/api-client";
import { ApiError } from "../../../services/api-error";

import {
  accountTokenSchema,
  newPasswordSchema,
  forgotPasswordFormSchema,
  messageResponseSchema,
  verificationResponseSchema,
  passwordUpdateResponseSchema,
} from "../schemas/account-security.schemas";

import type {
  ResetPasswordRequest,
  ChangePasswordRequest,
} from "../types/account-security.types";

function parseResponse<T>(
  schema: z.ZodType<T>,
  value: unknown,
): T {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new ApiError({
      kind: "unexpected",
      code: "INVALID_API_RESPONSE",
      message: "The server returned an unexpected response.",
    });
  }

  return result.data;
}

function parseInput<T>(
  schema: z.ZodType<T>,
  value: unknown,
): T {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new ApiError({
      kind: "validation",
      code: "VALIDATION_ERROR",
      message: "Check the information you entered.",
    });
  }

  return result.data;
}

const resetRequestSchema = z.strictObject({
  token: accountTokenSchema,
  newPassword: newPasswordSchema,
});

const changeRequestSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: newPasswordSchema,
}).refine(
  (value) => value.currentPassword !== value.newPassword,
);

const emailRequestTimeout = {
  timeout: 60_000,
};

export async function requestPasswordRecovery(
  email: string,
) {
  const input = parseInput(
    forgotPasswordFormSchema,
    { email },
  );

  const response = await apiClient.post(
    "/auth/forgot-password",
    input,
    emailRequestTimeout,
  );

  return parseResponse(
    messageResponseSchema,
    response.data,
  ).data;
}

export async function resendVerificationEmail() {
  const response = await apiClient.post(
    "/auth/resend-verification",
    {},
    emailRequestTimeout,
  );

  return parseResponse(
    messageResponseSchema,
    response.data,
  ).data;
}

export async function verifyEmail(token: string) {
  const input = parseInput(
    accountTokenSchema,
    token,
  );

  const response = await apiClient.post(
    "/auth/verify-email",
    { token: input },
  );

  return parseResponse(
    verificationResponseSchema,
    response.data,
  ).data;
}

export async function resetPassword(
  request: ResetPasswordRequest,
) {
  const input = parseInput(
    resetRequestSchema,
    request,
  );

  const response = await apiClient.post(
    "/auth/reset-password",
    input,
    emailRequestTimeout,
  );

  return parseResponse(
    passwordUpdateResponseSchema,
    response.data,
  ).data;
}

export async function changePassword(
  request: ChangePasswordRequest,
) {
  const input = parseInput(
    changeRequestSchema,
    request,
  );

  const response = await apiClient.post(
    "/auth/change-password",
    input,
    emailRequestTimeout,
  );

  return parseResponse(
    passwordUpdateResponseSchema,
    response.data,
  ).data;
}