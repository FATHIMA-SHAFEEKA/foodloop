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

import {
  sendSuccess,
  sendPaginated,
} from "../../utils/api-response.js";

import {
  createClaim,
  cancelClaim,
} from "./claim-mutation.service.js";

import {
  getOwnClaims,
  getClaimDetails,
} from "./claim-query.service.js";

import type {
  CreateClaimInput,
  OwnClaimsQuery,
  ClaimIdInput,
} from "./claim.schemas.js";

function mutationContext(
  req: Request,
  res: Response,
) {
  const identity = getAuthenticatedUser(res);

  return {
    receiverId: identity.userId,
    requestKey: requireIdempotencyKey(
      req.get("Idempotency-Key"),
    ),
    requestId:
      res.locals.requestId as string | undefined,
  };
}

export const createClaimController: RequestHandler =
  async (req, res) => {
    const input =
      getValidatedData<CreateClaimInput>(res);

    const result = await createClaim(
      mutationContext(req, res),
      input,
    );

    res.status(result.status).json(result.body);
  };

export const cancelClaimController: RequestHandler =
  async (req, res) => {
    const params = getValidatedData<ClaimIdInput>(
      res,
      "params",
    );

    const result = await cancelClaim({
      ...mutationContext(req, res),
      claimId: params.id,
    });

    res.status(result.status).json(result.body);
  };

export const getOwnClaimsController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const query = getValidatedData<OwnClaimsQuery>(
      res,
      "query",
    );

    const result = await getOwnClaims(
      identity.userId,
      query,
    );

    sendPaginated(res, result.items, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: Math.ceil(
        result.total / result.limit,
      ),
    });
  };

export const getClaimDetailsController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const params = getValidatedData<ClaimIdInput>(
      res,
      "params",
    );

    const result = await getClaimDetails(
      params.id,
      identity.userId,
      identity.role,
    );

    res.setHeader("Cache-Control", "no-store");

    sendSuccess(res, result);
  };
