import {
  confirmCollectionController,
} from "../pickup/collection.controller.js";

import {
  confirmCollectionSchema,
} from "../pickup/pickup.schemas.js";

import {
  getPickupInformationController,
} from "../pickup/pickup-query.controller.js";

import { Router } from "express";

import {
  authenticate,
} from "../../middleware/authenticate.middleware.js";

import {
  authorize,
} from "../../middleware/authorize.middleware.js";

import {
  requireTrustedOrigin,
} from "../../middleware/origin.middleware.js";

import {
  requireCsrf,
} from "../../middleware/csrf.middleware.js";

import {
  requireJson,
} from "../../middleware/content-type.middleware.js";

import {
  validate,
} from "../../middleware/validate.middleware.js";

import {
  createClaimSchema,
  cancelClaimSchema,
  claimIdSchema,
  ownClaimsQuerySchema,
} from "./claim.schemas.js";

import {
  createClaimController,
  cancelClaimController,
  getOwnClaimsController,
  getClaimDetailsController,
} from "./claim.controller.js";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize("RECEIVER"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(createClaimSchema),
  createClaimController,
);

router.get(
  "/me",
  authenticate,
  authorize("RECEIVER"),
  validate(ownClaimsQuerySchema, "query"),
  getOwnClaimsController,
);

router.get(
  "/:id",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  validate(claimIdSchema, "params"),
  getClaimDetailsController,
);

router.post(
  "/:id/cancel",
  authenticate,
  authorize("RECEIVER"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(claimIdSchema, "params"),
  validate(cancelClaimSchema),
  cancelClaimController,
);

router.get(
  "/:id/pickup-code",
  authenticate,
  authorize("RECEIVER"),
  validate(claimIdSchema, "params"),
  getPickupInformationController,
);

router.post(
  "/:id/collect",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(claimIdSchema, "params"),
  validate(confirmCollectionSchema),
  confirmCollectionController,
);

export default router;
