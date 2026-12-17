import {
  runTransaction,
  lockFoodListing,
  lockReservedClaims,
} from "../../database/transaction.js";

import type {
  TransactionClient,
} from "../../database/transaction.js";

import { AppError } from "../../errors/app-error.js";

import {
  acquireIdempotency,
  completeIdempotency,
  createRequestFingerprint,
} from "../../utils/idempotency.js";

import { recordAuditEvent } from "../../utils/audit.js";

import type {
  CreateListingInput,
} from "./listing.schemas.js";

type EditListingInput = Partial<CreateListingInput>;

type MutationContext = {
  donorId: string;
  listingId: string;
  requestKey: string;
  requestId?: string | undefined;
};

function conflict(message: string): never {
  throw new AppError({
    statusCode: 409,
    code: "CONFLICT",
    message,
  });
}

function invalid(message: string): never {
  throw new AppError({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message,
  });
}

function notFound(): never {
  throw new AppError({
    statusCode: 404,
    code: "NOT_FOUND",
    message: "Food listing not found.",
  });
}

async function requireActiveDonor(
  tx: TransactionClient,
  donorId: string,
) {
  const donor = await tx.user.findFirst({
    where: {
      id: donorId,
      role: "DONOR",
      accountStatus: "ACTIVE",
    },
    select: { id: true },
  });

  if (!donor) {
    throw new AppError({
      statusCode: 403,
      code: "FORBIDDEN",
      message: "This account cannot manage food listings.",
    });
  }
}

async function getLockedOwnedListing(
  tx: TransactionClient,
  context: MutationContext,
) {
  await lockFoodListing(tx, context.listingId);

  const listing = await tx.foodListing.findFirst({
    where: {
      id: context.listingId,
      donorId: context.donorId,
    },
  });

  return listing ?? notFound();
}

function requireEditable(
  listing: {
    status: string;
    pickupDeadline: Date;
  },
  now: Date,
) {
  if (
    listing.status !== "ACTIVE" ||
    listing.pickupDeadline <= now
  ) {
    conflict("This listing can no longer be modified.");
  }
}

export async function editListing(
  context: MutationContext,
  input: EditListingInput,
) {
  const operation = "LISTING_EDIT";

  return runTransaction(async (tx) => {
    await requireActiveDonor(tx, context.donorId);

    const idempotency = await acquireIdempotency(tx, {
      userId: context.donorId,
      operation,
      requestKey: context.requestKey,
      requestHash: createRequestFingerprint(
        operation,
        context.listingId,
        input,
      ),
    });

    const listing = await getLockedOwnedListing(
      tx,
      context,
    );

    if (idempotency.kind === "replay") {
      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    const now = new Date();

    requireEditable(listing, now);

    const activeClaims = await tx.claim.count({
      where: {
        listingId: listing.id,
        status: "RESERVED",
      },
    });

    // Protect food and pickup details after reservation or collection.
    if (
      activeClaims > 0 ||
      listing.reservedQuantity > 0 ||
      listing.collectedQuantity > 0
    ) {
      const restrictedFields = [
        "categoryId",
        "title",
        "description",
        "dietaryType",
        "allergenInformation",
        "storageInformation",
        "handlingInstructions",
        "preparedAt",
        "packagedAt",
        "pickupDeadline",
        "publicLocation",
        "pickupAddress",
        "pickupInstructions",
        "latitude",
        "longitude",
      ] as const;

      if (
        restrictedFields.some(
          (field) => input[field] !== undefined,
        )
      ) {
        conflict(
          "Only quantity changes are permitted when active reservations or completed collections exist.",
        );
      }
    }

    const totalQuantity =
      input.totalQuantity ?? listing.totalQuantity;

    const committedQuantity =
      listing.reservedQuantity +
      listing.collectedQuantity;

    if (totalQuantity < committedQuantity) {
      conflict(
        "Total quantity cannot be below reserved and collected quantities.",
      );
    }

    if (input.categoryId !== undefined) {
      const category = await tx.category.findFirst({
        where: {
          id: input.categoryId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!category) {
        invalid("Please select an active category.");
      }
    }

    const deadline =
      input.pickupDeadline ??
      listing.pickupDeadline;

    if (deadline <= now) {
      invalid("Pickup deadline must be in the future.");
    }

    const preparedAt =
      input.preparedAt === undefined
        ? listing.preparedAt
        : input.preparedAt;

    const packagedAt =
      input.packagedAt === undefined
        ? listing.packagedAt
        : input.packagedAt;

    if (
      (preparedAt && preparedAt > now) ||
      (packagedAt && packagedAt > now)
    ) {
      invalid("Food timestamps cannot be in the future.");
    }

    if (
      preparedAt &&
      packagedAt &&
      packagedAt < preparedAt
    ) {
      invalid("Packaging cannot precede preparation.");
    }

    const latitude =
      input.latitude === undefined
        ? listing.latitude
        : input.latitude;

    const longitude =
      input.longitude === undefined
        ? listing.longitude
        : input.longitude;

    if (
      (latitude === null) !==
      (longitude === null)
    ) {
      invalid("Both coordinates must be provided together.");
    }

    const availableQuantity =
      totalQuantity - committedQuantity;

    const completed =
      listing.collectedQuantity === totalQuantity &&
      listing.reservedQuantity === 0;

    const updated = await tx.foodListing.update({
      where: { id: listing.id },
      data: {
        ...input,
        totalQuantity,
        availableQuantity,
        status: completed ? "COMPLETED" : "ACTIVE",
        completedAt: completed ? now : null,
      },
      select: {
        id: true,
        status: true,
        totalQuantity: true,
        availableQuantity: true,
        reservedQuantity: true,
        collectedQuantity: true,
        unavailableQuantity: true,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.donorId,
      requestId: context.requestId,
      action: "LISTING_UPDATED",
      entityType: "FOOD_LISTING",
      entityId: listing.id,
      metadata: {
        previousTotalQuantity: listing.totalQuantity,
        totalQuantity: updated.totalQuantity,
        availableQuantity: updated.availableQuantity,
        changedFields: Object.keys(input),
        status: updated.status,
      },
    });

    if (completed) {
      await recordAuditEvent(tx, {
        actorId: context.donorId,
        requestId: context.requestId,
        action: "LISTING_COMPLETED",
        entityType: "FOOD_LISTING",
        entityId: listing.id,
      });
    }

    const body = {
      success: true,
      data: updated,
    };

    await completeIdempotency(
      tx,
      idempotency.recordId,
      {
        resourceId: listing.id,
        status: 200,
        body,
      },
    );

    return { status: 200, body };
  });
}

export async function cancelListing(
  context: MutationContext,
) {
  const operation = "LISTING_CANCEL";

  return runTransaction(async (tx) => {
    await requireActiveDonor(tx, context.donorId);

    const idempotency = await acquireIdempotency(tx, {
      userId: context.donorId,
      operation,
      requestKey: context.requestKey,
      requestHash: createRequestFingerprint(
        operation,
        context.listingId,
        {},
      ),
    });

    const listing = await getLockedOwnedListing(
      tx,
      context,
    );

    if (idempotency.kind === "replay") {
      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    const now = new Date();

    requireEditable(listing, now);

    const activeClaims = await lockReservedClaims(
      tx,
      listing.id,
    );

    const reservedTotal = activeClaims.reduce(
      (sum, claim) => sum + claim.quantity,
      0,
    );

    if (reservedTotal !== listing.reservedQuantity) {
      conflict(
        "Listing inventory requires reconciliation.",
      );
    }

    const claimIds = activeClaims.map(
      (claim) => claim.id,
    );

    if (claimIds.length > 0) {
      const cancelled = await tx.claim.updateMany({
        where: {
          id: { in: claimIds },
          status: "RESERVED",
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
        },
      });

      if (cancelled.count !== claimIds.length) {
        conflict("Reservation state changed. Please retry.");
      }

      await tx.pickupVerification.updateMany({
        where: {
          claimId: { in: claimIds },
          consumedAt: null,
          invalidatedAt: null,
        },
        data: {
          invalidatedAt: now,
          codeCiphertext: null,
          verificationExpiresAt: null,
        },
      });

      for (const claim of activeClaims) {
        await recordAuditEvent(tx, {
          actorId: context.donorId,
          requestId: context.requestId,
          action: "CLAIM_CANCELLED",
          entityType: "CLAIM",
          entityId: claim.id,
          metadata: {
            listingId: listing.id,
            quantity: claim.quantity,
            reason: "LISTING_CANCELLED",
          },
        });
      }
    }

    const updated = await tx.foodListing.update({
      where: { id: listing.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        availableQuantity: 0,
        reservedQuantity: 0,
        unavailableQuantity:
          listing.totalQuantity -
          listing.collectedQuantity,
      },
      select: {
        id: true,
        status: true,
        totalQuantity: true,
        availableQuantity: true,
        reservedQuantity: true,
        collectedQuantity: true,
        unavailableQuantity: true,
        cancelledAt: true,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.donorId,
      requestId: context.requestId,
      action: "LISTING_CANCELLED",
      entityType: "FOOD_LISTING",
      entityId: listing.id,
      metadata: {
        cancelledClaims: claimIds.length,
        collectedQuantity: updated.collectedQuantity,
        unavailableQuantity: updated.unavailableQuantity,
      },
    });

    const body = {
      success: true,
      data: {
        ...updated,
        cancelledAt:
          updated.cancelledAt?.toISOString() ?? null,
      },
    };

    await completeIdempotency(
      tx,
      idempotency.recordId,
      {
        resourceId: listing.id,
        status: 200,
        body,
      },
    );

    return { status: 200, body };
  });
}
