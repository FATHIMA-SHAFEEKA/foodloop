import type {
  Request,
  Response,
  RequestHandler,
} from "express";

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
  ListingIdInput,
} from "./listing-query.schemas.js";

import type {
  EditListingRequest,
} from "./listing-mutation.schemas.js";

import {
  editListing,
  cancelListing,
} from "./listing-mutation.service.js";

function getMutationContext(
  req: Request,
  res: Response,
) {
  const identity = getAuthenticatedUser(res);

  const params = getValidatedData<ListingIdInput>(
    res,
    "params",
  );

  return {
    donorId: identity.userId,
    listingId: params.id,
    requestId:
      res.locals.requestId as string | undefined,
    requestKey: requireIdempotencyKey(
      req.get("Idempotency-Key"),
    ),
  };
}

export const editListingController: RequestHandler =
  async (req, res) => {
    const context = getMutationContext(req, res);

    const input = getValidatedData<EditListingRequest>(
      res,
      "body",
    );

    const result = await editListing(
      context,
      input,
    );

    res.status(result.status).json(result.body);
  };

export const cancelListingController: RequestHandler =
  async (req, res) => {
    const context = getMutationContext(req, res);

    const result = await cancelListing(context);

    res.status(result.status).json(result.body);
  };
