import { z } from "zod";

import {
  apiClient,
} from "../../../services/api-client";

import {
  ApiError,
} from "../../../services/api-error";

import type {
  AuthUser,
} from "../types/auth.types";

import type {
  RegisterInput,
  LoginInput,
  RegisteredAccount,
  CurrentAccount,
  CsrfTokenResponse,
  UserProfile,
  UpdateProfileInput,
} from "../types/auth-api.types";

import {
  registerResponseSchema,
  loginResponseSchema,
  currentAccountResponseSchema,
  csrfTokenResponseSchema,
  profileResponseSchema,
} from "./auth-response.schemas";

function parseResponse<T>(
  schema: z.ZodType<T>,
  payload: unknown,
): T {
  const result = schema.safeParse(payload);

  if (!result.success) {
    throw new ApiError({
      kind: "unexpected",
      code: "INVALID_API_RESPONSE",
      message:
        "The server returned an unexpected response.",
    });
  }

  return result.data;
}

export async function registerAccount(
  input: RegisterInput,
): Promise<RegisteredAccount> {
  const response = await apiClient.post<unknown>(
    "/auth/register",
    input,
  );

  return parseResponse(
    registerResponseSchema,
    response.data,
  ).data;
}

export async function loginAccount(
  input: LoginInput,
): Promise<AuthUser> {
  const response = await apiClient.post<unknown>(
    "/auth/login",
    input,
  );

  return parseResponse(
    loginResponseSchema,
    response.data,
  ).data;
}

export async function getCurrentAccount(
  signal?: AbortSignal,
): Promise<CurrentAccount> {
  const response = await apiClient.get<unknown>(
    "/auth/me",
    {
      signal,
    },
  );

  return parseResponse(
    currentAccountResponseSchema,
    response.data,
  ).data;
}

export async function getCsrfToken(
  signal?: AbortSignal,
): Promise<CsrfTokenResponse> {
  const response = await apiClient.get<unknown>(
    "/auth/csrf-token",
    {
      signal,
    },
  );

  return parseResponse(
    csrfTokenResponseSchema,
    response.data,
  ).data;
}

export async function logoutAccount(): Promise<void> {
  const response = await apiClient.post(
    "/auth/logout",
  );

  if (response.status !== 204) {
    throw new ApiError({
      kind: "unexpected",
      code: "INVALID_API_RESPONSE",
      message:
        "The server returned an unexpected response.",
    });
  }
}

export async function getOwnProfile(
  signal?: AbortSignal,
): Promise<UserProfile> {
  const response = await apiClient.get<unknown>(
    "/users/me/profile",
    {
      signal,
    },
  );

  return parseResponse(
    profileResponseSchema,
    response.data,
  ).data;
}

export async function updateOwnProfile(
  input: UpdateProfileInput,
): Promise<UserProfile> {
  const response = await apiClient.patch<unknown>(
    "/users/me/profile",
    input,
  );

  return parseResponse(
    profileResponseSchema,
    response.data,
  ).data;
}