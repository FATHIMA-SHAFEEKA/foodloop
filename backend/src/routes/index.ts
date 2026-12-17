import { Router } from "express";

import healthRouter from
  "../modules/health/health.routes.js";

import authRouter from
  "../modules/auth/auth.routes.js";

import profileRouter from
  "../modules/profile/profile.routes.js";

const router = Router();

router.use("/health", healthRouter);

router.use("/auth", authRouter);

router.use("/users", profileRouter);

export default router;