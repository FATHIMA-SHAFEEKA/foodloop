import { prisma } from "../../database/prisma.js";

import {
  runTransaction,
  lockFoodListing,
  lockReservedClaims,
} from "../../database/transaction.js";

import { AppError } from "../../errors/app-error.js";

export type ExpiryResult = {
  listingId: string;
  expired: boolean;
  expiredClaims: number;
  unavailableQuantity: number;
};

function inventoryConflict(): never {
  throw new AppError({
    statusCode: 409,
    code: "CONFLICT",
    message: "Listing inventory requires reconciliation.",
  });
}

export async function expireListing(
  listingId: string,
): Promise<ExpiryResult> {
  return runTransaction(async (tx) => {
    await lockFoodListing(tx, listingId);

    const listing = await tx.foodListing.findUnique({
      where: { id: listingId },
    });

    if (!listing) {
      throw new AppError({
        statusCode: 404,
        code: "NOT_FOUND",
        message: "Food listing not found.",
      });
    }

    const now = new Date();

    if (
      listing.status !== "ACTIVE" ||
      listing.pickupDeadline.getTime() > now.getTime()
    ) {
      return {
        listingId,
        expired: false,
        expiredClaims: 0,
        unavailableQuantity: listing.unavailableQuantity,
      };
    }

    const claims = await lockReservedClaims(
      tx,
      listingId,
    );

    const quantities = [
      listing.totalQuantity,
      listing.availableQuantity,
      listing.reservedQuantity,
      listing.collectedQuantity,
      listing.unavailableQuantity,
    ];

    if (
      quantities.some(
        (value) =>
          !Number.isSafeInteger(value) || value < 0,
      ) ||
      listing.totalQuantity <= 0 ||
      listing.availableQuantity +
        listing.reservedQuantity +
        listing.collectedQuantity +
        listing.unavailableQuantity !==
        listing.totalQuantity
    ) {
      inventoryConflict();
    }

    const reservedTotal = claims.reduce(
      (sum, claim) => sum + claim.quantity,
      0,
    );

    if (reservedTotal !== listing.reservedQuantity) {
      inventoryConflict();
    }

    const claimIds = claims.map((claim) => claim.id);

    const unavailableQuantity =
      listing.unavailableQuantity +
      listing.availableQuantity +
      listing.reservedQuantity;

    if (claimIds.length > 0) {
      const updatedClaims = await tx.claim.updateMany({
        where: {
          id: { in: claimIds },
          listingId,
          status: "RESERVED",
        },
        data: {
          status: "EXPIRED",
          expiredAt: now,
        },
      });

      if (updatedClaims.count !== claimIds.length) {
        inventoryConflict();
      }

      await tx.pickupVerification.updateMany({
        where: {
          claimId: { in: claimIds },
          consumedAt: null,
        },
        data: {
          invalidatedAt: now,
          codeCiphertext: null,
          verificationExpiresAt: null,
        },
      });

      await tx.auditLog.createMany({
        data: claimIds.map((claimId) => ({
          actorId: null,
          action: "CLAIM_EXPIRED",
          entityType: "CLAIM",
          entityId: claimId,
          metadata: {
            listingId,
            reason: "PICKUP_DEADLINE_REACHED",
          },
        })),
      });
    }

    await tx.foodListing.update({
      where: { id: listingId },
      data: {
        status: "EXPIRED",
        expiredAt: now,
        availableQuantity: 0,
        reservedQuantity: 0,
        unavailableQuantity,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "LISTING_EXPIRED",
        entityType: "FOOD_LISTING",
        entityId: listingId,
        metadata: {
          expiredClaims: claimIds.length,
          unavailableQuantity,
          collectedQuantity: listing.collectedQuantity,
          reason: "PICKUP_DEADLINE_REACHED",
        },
      },
    });

    return {
      listingId,
      expired: true,
      expiredClaims: claimIds.length,
      unavailableQuantity,
    };
  });
}

export async function findOverdueListings(
  limit = 25,
): Promise<string[]> {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new RangeError("Invalid expiry batch size.");
  }

  const listings = await prisma.foodListing.findMany({
    where: {
      status: "ACTIVE",
      pickupDeadline: {
        lte: new Date(),
      },
    },
    select: {
      id: true,
    },
    orderBy: [
      { pickupDeadline: "asc" },
      { id: "asc" },
    ],
    take: limit,
  });

  return listings.map((listing) => listing.id);
}
