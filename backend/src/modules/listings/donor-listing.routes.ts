import { validate } from "../../middleware/validate.middleware.js";

import {
  ownerListingQuerySchema,
  listingIdSchema,
  claimsQuerySchema,
} from "./listing-query.schemas.js";

import {
  getAssociatedClaimsController,
  getDonorDashboardController,
} from "./dashboard.controller.js";

import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";

import {
  getOwnedListingsController,
} from "./listing-query.controller.js";

const router = Router();

router.get(
  "/listings",
  authenticate,
  authorize("DONOR"),
  validate(ownerListingQuerySchema, "query"),
  getOwnedListingsController,
);

router.get(
  "/listings/:id/claims",
  authenticate,
  authorize("DONOR"),
  validate(listingIdSchema, "params"),
  validate(claimsQuerySchema, "query"),
  getAssociatedClaimsController,
);

router.get(
  "/dashboard",
  authenticate,
  authorize("DONOR"),
  getDonorDashboardController,
);

export default router;
