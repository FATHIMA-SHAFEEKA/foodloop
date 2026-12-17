import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";

import { getCategoriesController } from "./category.controller.js";

const router = Router();

router.get(
  "/",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  getCategoriesController,
);

export default router;
