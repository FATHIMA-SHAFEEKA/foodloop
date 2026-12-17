import type { RequestHandler } from "express";

import { getAuthenticatedUser } from "../../utils/authenticated-user.js";
import { getValidatedData } from "../../utils/validated-data.js";
import {
  requireIdempotencyKey,
} from "../../utils/idempotency.js";

import type { CreateListingInput } from "./listing.schemas.js";

import { createListing } from "./listing.service.js";

export const createListingController: RequestHandler =
  async (req, res) => {
    const identity = getAuthenticatedUser(res);

    const input = getValidatedData<CreateListingInput>(res);

    const requestKey = requireIdempotencyKey(
      req.get("Idempotency-Key"),
    );

    const result = await createListing(
      identity.userId,
      input,
      requestKey,
      res.locals.requestId as string | undefined,
    );

    res.status(result.status).json(result.body);
  };
