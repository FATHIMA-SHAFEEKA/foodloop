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

import {
  verifyPickup,
} from "./pickup-verification.service.js";

import type {
  VerifyPickupInput,
} from "./pickup.schemas.js";

export const verifyPickupController: RequestHandler =
  async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const identity = getAuthenticatedUser(res);

    const input =
      getValidatedData<VerifyPickupInput>(res);

    const result = await verifyPickup(
      {
        donorId: identity.userId,
        sessionId: identity.sessionId,
        requestId:
          res.locals.requestId as string | undefined,
      },
      input,
    );

    sendSuccess(res, result);
  };
