import multer from "multer";
import type { RequestHandler } from "express";
import { AppError } from "../../errors/app-error.js";
import { imageConfig } from "./image.config.js";

const uploader = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: imageConfig.maxUploadBytes,
    files: 1,
    fields: 1,
    fieldSize: 1024,
    parts: 3,
  },

  fileFilter: (_request, file, callback) => {
    if (!imageConfig.acceptedMimeTypes.includes(file.mimetype)) {
      callback(
        new AppError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Only JPEG, PNG and WebP images are supported.",
        }),
      );

      return;
    }

    callback(null, true);
  },
}).single("image");

export const requireImageUpload: RequestHandler = (
  request,
  response,
  next,
) => {
  uploader(request, response, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(
        new AppError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message:
            error.code === "LIMIT_FILE_SIZE"
              ? "The image must not exceed 5 MiB."
              : "Invalid image upload.",
        }),
      );

      return;
    }

    if (error) {
      next(error);
      return;
    }

    if (!request.file) {
      next(
        new AppError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Select an image to upload.",
        }),
      );

      return;
    }

    next();
  });
};
