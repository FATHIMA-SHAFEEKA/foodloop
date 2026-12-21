import impactRoutes from "../modules/impact/impact.routes.js";
import notificationRouter from "../modules/notifications/notification.routes.js";

import pickupRouter from "../modules/pickup/pickup.routes.js";
import claimRouter from "../modules/claims/claim.routes.js";
import receiverDashboardRouter from
  "../modules/listings/receiver-dashboard.routes.js";

import donorListingRouter from
  "../modules/listings/donor-listing.routes.js";

import { Router } from "express";

import healthRouter from
  "../modules/health/health.routes.js";

import authRouter from
  "../modules/auth/auth.routes.js";

import profileRouter from
  "../modules/profile/profile.routes.js";

import categoryRouter from
  "../modules/categories/category.routes.js";

import listingRouter from
  "../modules/listings/listing.routes.js";

const router = Router();

router.use("/health", healthRouter);

router.use("/auth", authRouter);

router.use("/users", profileRouter);

router.use("/categories", categoryRouter);

router.use("/listings", listingRouter);
router.use("/claims", claimRouter);
router.use("/pickup", pickupRouter);
router.use("/donor", donorListingRouter);
router.use("/receiver", receiverDashboardRouter);

router.use("/notifications", notificationRouter);

router.use("/impact", impactRoutes);

export default router;
