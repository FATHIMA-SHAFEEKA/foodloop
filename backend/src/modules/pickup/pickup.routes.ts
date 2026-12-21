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
  verifyPickupSchema,
} from "./pickup.schemas.js";

import {
  verifyPickupController,
} from "./pickup-verification.controller.js";

const router = Router();

router.post(
  "/verify",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(verifyPickupSchema),
  verifyPickupController,
);

export default router;
