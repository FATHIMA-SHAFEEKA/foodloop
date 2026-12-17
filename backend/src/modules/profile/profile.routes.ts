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
  updateProfileSchema,
} from "./profile.schemas.js";

import {
  getProfileController,
  updateProfileController,
} from "./profile.controller.js";

const router = Router();

router.get(
  "/me/profile",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  getProfileController,
);

router.patch(
  "/me/profile",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(updateProfileSchema),
  updateProfileController,
);

export default router;