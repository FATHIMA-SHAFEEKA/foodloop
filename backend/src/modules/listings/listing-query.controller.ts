import type { RequestHandler } from "express";

import { getAuthenticatedUser } from "../../utils/authenticated-user.js";
import { getValidatedData } from "../../utils/validated-data.js";
import { sendSuccess, sendPaginated } from "../../utils/api-response.js";

import type {
  DiscoveryQueryInput,
  OwnerListingQueryInput,
  ListingIdInput,
} from "./listing-query.schemas.js";

import {
  browseListings,
  getOwnedListings,
  getListingDetails,
} from "./listing-query.service.js";

export const browseListingsController: RequestHandler =
  async (_req, res) => {
    const query = getValidatedData<DiscoveryQueryInput>(
      res,
      "query",
    );

    const result = await browseListings(query);

    sendPaginated(res, result.items, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / result.limit),
    });
  };

export const getOwnedListingsController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const query = getValidatedData<OwnerListingQueryInput>(
      res,
      "query",
    );

    const result = await getOwnedListings(
      identity.userId,
      query,
    );

    sendPaginated(res, result.items, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / result.limit),
    });
  };

export const getListingDetailsController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const params = getValidatedData<ListingIdInput>(
      res,
      "params",
    );

    const result = await getListingDetails(
      params.id,
      identity.userId,
      identity.role,
    );

    sendSuccess(res, result);
  };
