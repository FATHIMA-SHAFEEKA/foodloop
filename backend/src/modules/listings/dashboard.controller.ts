import type { RequestHandler } from "express";

import { getAuthenticatedUser } from "../../utils/authenticated-user.js";
import { getValidatedData } from "../../utils/validated-data.js";
import { sendSuccess, sendPaginated } from "../../utils/api-response.js";

import type {
  ListingIdInput,
  ClaimsQueryInput,
} from "./listing-query.schemas.js";

import {
  getAssociatedClaims,
} from "./listing-claims.service.js";

import {
  getDonorDashboard,
  getReceiverDashboard,
} from "./dashboard.service.js";

export const getAssociatedClaimsController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const params = getValidatedData<ListingIdInput>(
      res,
      "params",
    );

    const query = getValidatedData<ClaimsQueryInput>(
      res,
      "query",
    );

    const result = await getAssociatedClaims(
      identity.userId,
      params.id,
      query.page,
      query.limit,
    );

    sendPaginated(res, result.items, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / result.limit),
    });
  };

export const getDonorDashboardController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const result = await getDonorDashboard(
      identity.userId,
    );

    sendSuccess(res, result);
  };

export const getReceiverDashboardController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const result = await getReceiverDashboard(
      identity.userId,
    );

    sendSuccess(res, result);
  };
