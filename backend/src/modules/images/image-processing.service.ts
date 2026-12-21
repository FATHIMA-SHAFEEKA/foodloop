import sharp from "sharp";
import { AppError } from "../../errors/app-error.js";
import { imageConfig } from "./image.config.js";

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  size: number;
  mimeType: "image/webp";
}

function invalidImage(message: string): AppError {
  return new AppError({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message,
  });
}

export async function processListingImage(
  input: Buffer,
): Promise<ProcessedImage> {
  if (
    input.length === 0 ||
    input.length > imageConfig.maxUploadBytes
  ) {
    throw invalidImage(
      "Select an image no larger than 5 MiB.",
    );
  }

  try {
    const image = sharp(input, {
      limitInputPixels: imageConfig.maxInputPixels,
      failOn: "error",
    });

    const metadata = await image.metadata();

    if (
      !metadata.format ||
      !["jpeg", "png", "webp"].includes(metadata.format)
    ) {
      throw invalidImage(
        "Only JPEG, PNG and WebP images are supported.",
      );
    }

    if (
      !metadata.width ||
      !metadata.height ||
      (metadata.pages ?? 1) > 1
    ) {
      throw invalidImage(
        "Select a valid, non-animated image.",
      );
    }

    const result = await image
      .rotate()
      .resize({
        width: imageConfig.maxWidth,
        height: imageConfig.maxHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({
        quality: imageConfig.quality,
      })
      .toBuffer({ resolveWithObject: true });

    if (
      result.data.length === 0 ||
      result.data.length > imageConfig.maxOutputBytes
    ) {
      throw invalidImage(
        "The processed image exceeds the allowed size.",
      );
    }

    return {
      buffer: result.data,
      width: result.info.width,
      height: result.info.height,
      size: result.data.length,
      mimeType: "image/webp",
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw invalidImage(
      "The image could not be processed. Select another file.",
    );
  }
}
