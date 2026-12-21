import { randomUUID } from "node:crypto";
import { prisma } from "../../database/prisma.js";
import {
  runTransaction,
  lockFoodListing,
} from "../../database/transaction.js";
import { AppError } from "../../errors/app-error.js";
import { imageConfig } from "./image.config.js";
import { processListingImage } from "./image-processing.service.js";
import { imageStorage } from "./image-storage.service.js";

type ImageActor = {
  userId: string;
  role: string;
};

const publicImageSelect = {
  id: true,
  imageUrl: true,
  altText: true,
  sortOrder: true,
  createdAt: true,
} as const;

function notFound(): AppError {
  return new AppError({
    statusCode: 404,
    code: "NOT_FOUND",
    message: "Food listing or image not found.",
  });
}

function conflict(message: string): AppError {
  return new AppError({
    statusCode: 409,
    code: "CONFLICT",
    message,
  });
}

async function assertReadable(
  actor: ImageActor,
  listingId: string,
): Promise<void> {
  const listing = await prisma.foodListing.findFirst({
    where: {
      id: listingId,
      ...(actor.role === "DONOR"
        ? {
            donorId: actor.userId,
          }
        : {
            status: "ACTIVE" as const,
            pickupDeadline: { gt: new Date() },
            availableQuantity: { gt: 0 },
            category: { isActive: true },
            donor: { accountStatus: "ACTIVE" as const },
          }),
    },
    select: { id: true },
  });

  if (!listing) {
    throw notFound();
  }
}

export async function listImages(
  actor: ImageActor,
  listingId: string,
) {
  await assertReadable(actor, listingId);

  return prisma.foodListingImage.findMany({
    where: { listingId },
    select: publicImageSelect,
    orderBy: [
      { sortOrder: "asc" },
      { id: "asc" },
    ],
  });
}

export async function readImage(
  actor: ImageActor,
  listingId: string,
  imageId: string,
): Promise<Buffer> {
  await assertReadable(actor, listingId);

  const image = await prisma.foodListingImage.findFirst({
    where: {
      id: imageId,
      listingId,
    },
    select: { storageKey: true },
  });

  if (!image?.storageKey) {
    throw notFound();
  }

  try {
    return await imageStorage.read(image.storageKey);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      throw notFound();
    }

    throw error;
  }
}

export async function uploadImage(
  donorId: string,
  listingId: string,
  input: Buffer,
  altText: string | null,
) {
  // Reject unauthorized or unavailable listings before decoding.

  const initial = await prisma.foodListing.findFirst({
    where: {
      id: listingId,
      donorId,
    },
    select: {
      id: true,
      status: true,
      pickupDeadline: true,
    },
  });

  if (!initial) {
    throw notFound();
  }

  if (
    initial.status !== "ACTIVE" ||
    initial.pickupDeadline <= new Date()
  ) {
    throw conflict("This listing can no longer be modified.");
  }

  const processed = await processListingImage(input);
  const stored = await imageStorage.save(processed.buffer);
  const imageId = randomUUID();

  try {
    return await runTransaction(async (tx) => {
      await lockFoodListing(tx, listingId);

      const listing = await tx.foodListing.findFirst({
        where: {
          id: listingId,
          donorId,
        },
        select: {
          id: true,
          status: true,
          pickupDeadline: true,
        },
      });

      if (!listing) {
        throw notFound();
      }

      if (
        listing.status !== "ACTIVE" ||
        listing.pickupDeadline <= new Date()
      ) {
        throw conflict("This listing can no longer be modified.");
      }

      const count = await tx.foodListingImage.count({
        where: { listingId },
      });

      if (count >= imageConfig.maxImagesPerListing) {
        throw conflict(
          "A listing can contain a maximum of five images.",
        );
      }

      const last = await tx.foodListingImage.findFirst({
        where: { listingId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      });

      const image = await tx.foodListingImage.create({
        data: {
          id: imageId,
          listingId,
          storageKey: stored.storageKey,
          imageUrl:
            `/api/v1/listings/${listingId}/images/${imageId}/content`,
          altText,
          sortOrder: last ? last.sortOrder + 1 : 0,
        },
        select: publicImageSelect,
      });

      await tx.auditLog.create({
        data: {
          actorId: donorId,
          action: "LISTING_IMAGE_ADDED",
          entityType: "FOOD_LISTING",
          entityId: listingId,
          metadata: { imageId },
        },
      });

      return image;
    });
  } catch (error) {
    // Preserve a file if the database commit outcome is uncertain.
    // Reconcile the image row before attempting cleanup.

    try {
      const committed = await prisma.foodListingImage.findUnique({
        where: { id: imageId },
        select: publicImageSelect,
      });

      if (committed) {
        return committed;
      }

      await imageStorage.remove(stored.storageKey);
    } catch {
      // Deferred orphan reconciliation must handle cleanup failures.
    }

    throw error;
  }
}

export async function deleteImage(
  donorId: string,
  listingId: string,
  imageId: string,
): Promise<void> {
  const storageKey = await runTransaction(async (tx) => {
    await lockFoodListing(tx, listingId);

    const listing = await tx.foodListing.findFirst({
      where: {
        id: listingId,
        donorId,
      },
      select: {
        id: true,
        status: true,
        pickupDeadline: true,
      },
    });

    if (!listing) {
      throw notFound();
    }

    if (
      listing.status !== "ACTIVE" ||
      listing.pickupDeadline <= new Date()
    ) {
      throw conflict("This listing can no longer be modified.");
    }

    const image = await tx.foodListingImage.findFirst({
      where: {
        id: imageId,
        listingId,
      },
      select: {
        id: true,
        storageKey: true,
      },
    });

    if (!image) {
      throw notFound();
    }

    await tx.foodListingImage.delete({
      where: { id: image.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: donorId,
        action: "LISTING_IMAGE_REMOVED",
        entityType: "FOOD_LISTING",
        entityId: listingId,
        metadata: { imageId },
      },
    });

    return image.storageKey;
  });

  // Delete storage only after the database transaction commits.

  if (storageKey) {
    try {
      await imageStorage.remove(storageKey);
    } catch {
      // The image is no longer accessible through the API.
      // Deferred orphan reconciliation handles storage cleanup.
    }
  }
}
