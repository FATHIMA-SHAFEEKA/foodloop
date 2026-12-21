import imageRouter from "../images/image.routes.js";
import {
  editListingSchema,
  cancelListingSchema,
} from "./listing-mutation.schemas.js";

import {
  discoveryQuerySchema,
  listingIdSchema,
} from "./listing-query.schemas.js";

import {
  editListingController,
  cancelListingController,
} from "./listing-mutation.controller.js";

import {
  browseListingsController,
  getListingDetailsController,
} from "./listing-query.controller.js";

import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";
import { requireCsrf } from "../../middleware/csrf.middleware.js";
import { requireJson } from "../../middleware/content-type.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";

import { createListingSchema } from "./listing.schemas.js";
import { createListingController } from "./listing.controller.js";

const router = Router();

router.use(imageRouter);

router.post(
  "/",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(createListingSchema),
  createListingController,
);

router.get(
  "/",
  authenticate,
  authorize("RECEIVER"),
  validate(discoveryQuerySchema, "query"),
  browseListingsController,
);

router.get(
  "/:id",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  validate(listingIdSchema, "params"),
  getListingDetailsController,
);

router.patch(
  "/:id",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(listingIdSchema, "params"),
  validate(editListingSchema),
  editListingController,
);

router.post(
  "/:id/cancel",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(listingIdSchema, "params"),
  validate(cancelListingSchema),
  cancelListingController,
);

export default router;
