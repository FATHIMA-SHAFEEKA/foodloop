import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.middleware.js";
import { authorize } from "../../middleware/authorize.middleware.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";
import { requireCsrf } from "../../middleware/csrf.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { getAuthenticatedUser } from "../../utils/authenticated-user.js";
import {
  sendSuccess,
  sendNoContent,
} from "../../utils/api-response.js";
import { AppError } from "../../errors/app-error.js";
import { requireImageUpload } from "./image-upload.middleware.js";
import {
  listImages,
  readImage,
  uploadImage,
  deleteImage,
} from "./image-management.service.js";

const router = Router();

const listingParams = z.object({
  id: z.uuid(),
}).strict();

const imageParams = z.object({
  id: z.uuid(),
  imageId: z.uuid(),
}).strict();

const uploadFields = z.object({
  altText: z.string().trim().max(255).optional(),
}).strict();

// Bound concurrent multipart uploads within this process.

let activeUploads = 0;
const maxConcurrentUploads = 4;

router.get(
  "/:id/images",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  validate(listingParams, "params"),
  async (req, res) => {
    const { id } = listingParams.parse(req.params);
    const actor = getAuthenticatedUser(res);

    res.setHeader("Cache-Control", "no-store");

    sendSuccess(res, await listImages(actor, id));
  },
);

router.get(
  "/:id/images/:imageId/content",
  authenticate,
  authorize("DONOR", "RECEIVER"),
  validate(imageParams, "params"),
  async (req, res) => {
    const { id, imageId } = imageParams.parse(req.params);
    const actor = getAuthenticatedUser(res);

    const buffer = await readImage(actor, id, imageId);

    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "image/webp");

    res.status(200).send(buffer);
  },
);

router.post(
  "/:id/images",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  validate(listingParams, "params"),

  (_req, res, next) => {
    if (activeUploads >= maxConcurrentUploads) {
      next(
        new AppError({
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          message: "Image uploads are busy. Try again shortly.",
        }),
      );

      return;
    }

    activeUploads += 1;

    let released = false;

    const release = () => {
      if (!released) {
        released = true;
        activeUploads -= 1;
      }
    };

    res.once("finish", release);
    res.once("close", release);

    next();
  },

  requireImageUpload,

  async (req, res) => {
    const { id } = listingParams.parse(req.params);
    const actor = getAuthenticatedUser(res);

    const fields = uploadFields.safeParse(req.body ?? {});

    if (!fields.success || !req.file) {
      throw new AppError({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Invalid image or alternative text.",
      });
    }

    const image = await uploadImage(
      actor.userId,
      id,
      req.file.buffer,
      fields.data.altText || null,
    );

    res.setHeader("Cache-Control", "no-store");

    sendSuccess(res, image, 201);
  },
);

router.delete(
  "/:id/images/:imageId",
  authenticate,
  authorize("DONOR"),
  requireTrustedOrigin,
  requireCsrf,
  validate(imageParams, "params"),
  async (req, res) => {
    const { id, imageId } = imageParams.parse(req.params);
    const actor = getAuthenticatedUser(res);

    await deleteImage(actor.userId, id, imageId);

    res.setHeader("Cache-Control", "no-store");

    sendNoContent(res);
  },
);

export default router;
