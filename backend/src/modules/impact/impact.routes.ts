import { Router } from "express";

import {
  authenticate,
} from "../../middleware/authenticate.middleware.js";

import {
  authorize,
} from "../../middleware/authorize.middleware.js";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import {
  getPersonalImpact,
} from "./impact.service.js";

const router = Router();

router.get(
  "/me",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    res.setHeader("Cache-Control", "no-store");

    const impact = await getPersonalImpact(
      identity.userId,
      identity.role,
    );

    sendSuccess(res, impact);
  },
);

export default router;
