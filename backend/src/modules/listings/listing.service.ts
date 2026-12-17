import { runTransaction } from "../../database/transaction.js";

import type { Prisma } from "../../generated/prisma/client.js";

import {
  acquireIdempotency,
  completeIdempotency,
  createRequestFingerprint,
} from "../../utils/idempotency.js";

import { recordAuditEvent } from "../../utils/audit.js";

import { AppError } from "../../errors/app-error.js";

import type { CreateListingInput } from "./listing.schemas.js";

export async function createListing(
  donorId: string,
  input: CreateListingInput,
  requestKey: string,
  requestId?: string,
) {
  const operation = "LISTING_PUBLISH";

  const requestHash = createRequestFingerprint(
    operation,
    null,
    input,
  );

  return runTransaction(async (tx) => {

    const donor = await tx.user.findFirst({
      where: {
        id: donorId,
        role: "DONOR",
        accountStatus: "ACTIVE",
      },
      select: {
        id: true,
      },
    });

    if (!donor) {
      throw new AppError({
        statusCode: 403,
        code: "FORBIDDEN",
        message: "This account cannot publish food listings.",
      });
    }

    const idempotency = await acquireIdempotency(
      tx,
      {
        userId: donorId,
        operation,
        requestKey,
        requestHash,
      },
    );

    if (idempotency.kind === "replay") {
      const ownedListing = await tx.foodListing.findFirst({
        where: {
          id: idempotency.resultReference ?? "",
          donorId,
        },
        select: {
          id: true,
        },
      });

      if (!ownedListing) {
        throw new AppError({
          statusCode: 404,
          code: "NOT_FOUND",
          message: "Food listing not found.",
        });
      }

      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    const category = await tx.category.findFirst({
      where: {
        id: input.categoryId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!category) {
      throw new AppError({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Please select an active food category.",
      });
    }

    if (input.pickupDeadline <= new Date()) {
      throw new AppError({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Pickup deadline must be in the future.",
      });
    }

    const listing = await tx.foodListing.create({
      data: {
        donorId,
        categoryId: input.categoryId,

        title: input.title,
        description: input.description,
        dietaryType: input.dietaryType,

        allergenInformation: input.allergenInformation,
        storageInformation: input.storageInformation,
        handlingInstructions: input.handlingInstructions,

        totalQuantity: input.totalQuantity,
        availableQuantity: input.totalQuantity,
        reservedQuantity: 0,
        collectedQuantity: 0,
        unavailableQuantity: 0,

        preparedAt: input.preparedAt ?? null,
        packagedAt: input.packagedAt ?? null,
        pickupDeadline: input.pickupDeadline,

        publicLocation: input.publicLocation,
        pickupAddress: input.pickupAddress,
        pickupInstructions: input.pickupInstructions ?? null,

        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,

        status: "ACTIVE",
      },
      select: {
        id: true,
        donorId: true,
        categoryId: true,
        title: true,
        description: true,
        dietaryType: true,
        allergenInformation: true,
        storageInformation: true,
        handlingInstructions: true,
        totalQuantity: true,
        availableQuantity: true,
        reservedQuantity: true,
        collectedQuantity: true,
        unavailableQuantity: true,
        preparedAt: true,
        packagedAt: true,
        pickupDeadline: true,
        publicLocation: true,
        pickupAddress: true,
        pickupInstructions: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    await recordAuditEvent(tx, {
      actorId: donorId,
      requestId,
      action: "LISTING_PUBLISHED",
      entityType: "FOOD_LISTING",
      entityId: listing.id,
      metadata: {
        categoryId: listing.categoryId,
        totalQuantity: listing.totalQuantity,
        status: listing.status,
      },
    });

    const {
      pickupAddress: _pickupAddress,
      pickupInstructions: _pickupInstructions,
      ...safeListing
    } = listing;

    const body = JSON.parse(
      JSON.stringify({
        success: true,
        data: safeListing,
      }),
    ) as Prisma.InputJsonObject;

    await completeIdempotency(
      tx,
      idempotency.recordId,
      {
        resourceId: listing.id,
        status: 201,
        body,
      },
    );

    return {
      status: 201,
      body,
    };
  });
}
