import { z } from "zod";

import { apiClient } from "../../../services/api-client";
import { ApiError } from "../../../services/api-error";

import {
  createdClaimSchema,
  claimDetailsSchema,
  claimHistoryResponseSchema,
  cancelledClaimSchema,
  pickupInformationSchema,
  pickupVerificationSchema,
  collectionResultSchema,
  claimSuccessSchema,
} from "../schemas/claim-response.schemas";

import {
  createClaimRequestSchema,
  verifyPickupRequestSchema,
} from "../schemas/claim-input.schemas";

import type {
  CreateClaimRequest,
  VerifyPickupRequest,
} from "../schemas/claim-input.schemas";

import type {
  ClaimHistoryQuery,
} from "../types/claim.types";

function parseResponse<T>(
  schema: z.ZodType<T>,
  payload: unknown,
): T {
  const result = schema.safeParse(payload);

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
  payload: unknown,
): T {
  const result = schema.safeParse(payload);

  if (!result.success) {
    throw new ApiError({
      kind: "validation",
      code: "VALIDATION_ERROR",
      message: "Please check the reservation information.",
      details: result.error.issues,
    });
  }

  return result.data;
}

function mutationConfig(key: string) {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) {
    throw new ApiError({
      kind: "validation",
      code: "INVALID_IDEMPOTENCY_KEY",
      message: "Unable to prepare this request.",
    });
  }

  return {
    headers: {
      "Idempotency-Key": key,
    },
  };
}

function claimPath(id: string) {
  return `/claims/${encodeURIComponent(id)}`;
}

export async function createClaim(
  input: CreateClaimRequest,
  key: string,
) {
  const payload = parseInput(
    createClaimRequestSchema,
    input,
  );

  const response = await apiClient.post<unknown>(
    "/claims",
    payload,
    mutationConfig(key),
  );

  return parseResponse(
    claimSuccessSchema(createdClaimSchema),
    response.data,
  ).data;
}

export async function getOwnClaims(
  params: ClaimHistoryQuery = {},
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(
    "/claims/me",
    { params, signal },
  );

  return parseResponse(
    claimHistoryResponseSchema,
    response.data,
  );
}

export async function getClaimDetails(
  id: string,
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(
    claimPath(id),
    { signal },
  );

  return parseResponse(
    claimSuccessSchema(claimDetailsSchema),
    response.data,
  ).data;
}

export async function cancelClaim(
  id: string,
  key: string,
) {
  const response = await apiClient.post<unknown>(
    `${claimPath(id)}/cancel`,
    {},
    mutationConfig(key),
  );

  return parseResponse(
    claimSuccessSchema(cancelledClaimSchema),
    response.data,
  ).data;
}

export async function getPickupInformation(
  id: string,
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(
    `${claimPath(id)}/pickup-code`,
    { signal },
  );

  return parseResponse(
    claimSuccessSchema(pickupInformationSchema),
    response.data,
  ).data;
}

export async function verifyPickup(
  input: VerifyPickupRequest,
) {
  const payload = parseInput(
    verifyPickupRequestSchema,
    input,
  );

  const response = await apiClient.post<unknown>(
    "/pickup/verify",
    payload,
  );

  return parseResponse(
    claimSuccessSchema(pickupVerificationSchema),
    response.data,
  ).data;
}

export async function confirmCollection(
  id: string,
  key: string,
) {
  const response = await apiClient.post<unknown>(
    `${claimPath(id)}/collect`,
    {},
    mutationConfig(key),
  );

  return parseResponse(
    claimSuccessSchema(collectionResultSchema),
    response.data,
  ).data;
}
