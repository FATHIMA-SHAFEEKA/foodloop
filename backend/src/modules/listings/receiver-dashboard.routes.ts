import { Router } from "express";

import {
  authenticate,
} from "../../middleware/authenticate.middleware.js";

import {
  authorize,
} from "../../middleware/authorize.middleware.js";

import {
  getReceiverDashboardController,
} from "./dashboard.controller.js";

const router = Router();

router.get(
  "/dashboard",
  authenticate,
  authorize("RECEIVER"),
  getReceiverDashboardController,
);

export default router;
