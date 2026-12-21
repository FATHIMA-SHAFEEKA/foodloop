import type { RequestHandler } from "express";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  getValidatedData,
} from "../../utils/validated-data.js";

import {
  requireIdempotencyKey,
} from "../../utils/idempotency.js";

import type {
  ClaimIdInput,
} from "../claims/claim.schemas.js";

import {
  confirmCollection,
} from "./collection.service.js";

export const confirmCollectionController: RequestHandler =
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const identity = getAuthenticatedUser(res);

    const params = getValidatedData<ClaimIdInput>(
      res,
      "params",
    );

    const result = await confirmCollection({
      donorId: identity.userId,
      sessionId: identity.sessionId,
      claimId: params.id,
      requestKey: requireIdempotencyKey(
        req.get("Idempotency-Key"),
      ),
      requestId:
        res.locals.requestId as string | undefined,
    });

    res.status(result.status).json(result.body);
  };
