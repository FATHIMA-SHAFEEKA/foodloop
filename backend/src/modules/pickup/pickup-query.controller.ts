import type { RequestHandler } from "express";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  getValidatedData,
} from "../../utils/validated-data.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import type {
  ClaimIdInput,
} from "../claims/claim.schemas.js";

import {
  getPickupInformation,
} from "./pickup-query.service.js";

export const getPickupInformationController: RequestHandler =
  async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const identity = getAuthenticatedUser(res);

    const params = getValidatedData<ClaimIdInput>(
      res,
      "params",
    );

    const result = await getPickupInformation(
      identity.userId,
      params.id,
    );

    sendSuccess(res, result);
  };
