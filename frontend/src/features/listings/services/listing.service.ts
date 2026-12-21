import { z } from "zod";
import { apiClient } from "../../../services/api-client";
import { ApiError } from "../../../services/api-error";

import {
  categorySchema,
  listingSummarySchema,
  publicListingSchema,
  ownedListingSchema,
  publishedListingSchema,
  inventorySchema,
  cancelledListingSchema,
  associatedClaimSchema,
  donorDashboardSchema,
  receiverDashboardSchema,
  successSchema,
  paginatedSchema,
} from "../schemas/listing-response.schemas";

import {
  createListingRequestSchema,
  editListingSchema,
} from "../schemas/listing-input.schemas";

import type {
  CreateListingInput,
  EditListingInput,
} from "../schemas/listing-input.schemas";

import type {
  DiscoveryQuery,
  OwnedListingQuery,
  PaginationQuery,
} from "../types/listing.types";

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
      message: "Please check the listing information.",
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
    headers: { "Idempotency-Key": key },
  };
}

function listingPath(id: string) {
  return `/listings/${encodeURIComponent(id)}`;
}

export async function getCategories(signal?: AbortSignal) {
  const response = await apiClient.get<unknown>("/categories", { signal });

  return parseResponse(
    successSchema(z.array(categorySchema)),
    response.data,
  ).data;
}

export async function getDonorDashboard(signal?: AbortSignal) {
  const response = await apiClient.get<unknown>("/donor/dashboard", { signal });

  return parseResponse(
    successSchema(donorDashboardSchema),
    response.data,
  ).data;
}

export async function getReceiverDashboard(signal?: AbortSignal) {
  const response = await apiClient.get<unknown>("/receiver/dashboard", { signal });

  return parseResponse(
    successSchema(receiverDashboardSchema),
    response.data,
  ).data;
}

export async function browseListings(
  params: DiscoveryQuery = {},
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>("/listings", {
    params,
    signal,
  });

  return parseResponse(
    paginatedSchema(listingSummarySchema),
    response.data,
  );
}

export async function getOwnedListings(
  params: OwnedListingQuery = {},
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>("/donor/listings", {
    params,
    signal,
  });

  return parseResponse(
    paginatedSchema(ownedListingSchema),
    response.data,
  );
}

export async function getOwnedListing(
  id: string,
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(listingPath(id), { signal });

  return parseResponse(
    successSchema(ownedListingSchema),
    response.data,
  ).data;
}

export async function getPublicListing(
  id: string,
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(listingPath(id), { signal });

  return parseResponse(
    successSchema(publicListingSchema),
    response.data,
  ).data;
}

export async function getAssociatedClaims(
  id: string,
  params: PaginationQuery = {},
  signal?: AbortSignal,
) {
  const response = await apiClient.get<unknown>(
    `/donor${listingPath(id)}/claims`,
    { params, signal },
  );

  return parseResponse(
    paginatedSchema(associatedClaimSchema),
    response.data,
  );
}

export async function publishListing(
  input: CreateListingInput,
  key: string,
) {
  const payload = parseInput(createListingRequestSchema, input);

  const response = await apiClient.post<unknown>(
    "/listings",
    payload,
    mutationConfig(key),
  );

  return parseResponse(
    successSchema(publishedListingSchema),
    response.data,
  ).data;
}

export async function editListing(
  id: string,
  input: EditListingInput,
  key: string,
) {
  const payload = parseInput(editListingSchema, input);

  const response = await apiClient.patch<unknown>(
    listingPath(id),
    payload,
    mutationConfig(key),
  );

  return parseResponse(
    successSchema(inventorySchema),
    response.data,
  ).data;
}

export async function cancelListing(
  id: string,
  key: string,
) {
  const response = await apiClient.post<unknown>(
    `${listingPath(id)}/cancel`,
    {},
    mutationConfig(key),
  );

  return parseResponse(
    successSchema(cancelledListingSchema),
    response.data,
  ).data;
}
