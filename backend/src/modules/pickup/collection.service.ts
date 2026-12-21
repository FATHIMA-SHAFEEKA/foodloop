import {
  runTransaction,
  lockFoodListing,
  lockReservedClaims,
} from "../../database/transaction.js";

import { authConfig } from "../../config/auth.js";
import { AppError } from "../../errors/app-error.js";

import {
  acquireIdempotency,
  completeIdempotency,
  createRequestFingerprint,
} from "../../utils/idempotency.js";

import {
  recordAuditEvent,
} from "../../utils/audit.js";

type CollectionContext = {
  donorId: string;
  sessionId: string;
  claimId: string;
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

function notFound(): never {
  throw new AppError({
    statusCode: 404,
    code: "NOT_FOUND",
    message: "Reservation not found.",
  });
}

export async function confirmCollection(
  context: CollectionContext,
) {
  const operation = "COLLECTION_CONFIRM";

  return runTransaction(async (tx) => {
    const idempotency = await acquireIdempotency(
      tx,
      {
        userId: context.donorId,
        operation,
        requestKey: context.requestKey,
        requestHash: createRequestFingerprint(
          operation,
          context.claimId,
          {},
        ),
      },
    );

    const preliminary = await tx.claim.findFirst({
      where: {
        id: context.claimId,
        listing: {
          donorId: context.donorId,
        },
      },
      select: {
        listingId: true,
      },
    });

    if (!preliminary) {
      notFound();
    }

    await lockFoodListing(
      tx,
      preliminary.listingId,
    );

    const activeClaims = await lockReservedClaims(
      tx,
      preliminary.listingId,
    );

    const claim = await tx.claim.findFirst({
      where: {
        id: context.claimId,
        listingId: preliminary.listingId,
        listing: {
          donorId: context.donorId,
        },
      },
      include: {
        listing: true,
        pickupVerification: true,
      },
    });

    if (!claim) {
      notFound();
    }

    const now = new Date();

    const session = await tx.session.findFirst({
      where: {
        id: context.sessionId,
        userId: context.donorId,
        revokedAt: null,
        expiresAt: { gt: now },
        user: {
          role: "DONOR",
          accountStatus: "ACTIVE",
        },
      },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    if (
      !session ||
      (
        session.lastUsedAt ??
        session.createdAt
      ).getTime() <=
        now.getTime() -
        authConfig.sessionIdleLifetimeMs
    ) {
      throw new AppError({
        statusCode: 401,
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      });
    }

    if (idempotency.kind === "replay") {
      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    const listing = claim.listing;
    const credential = claim.pickupVerification;

    if (
      claim.status !== "RESERVED" ||
      listing.status !== "ACTIVE" ||
      listing.pickupDeadline <= now
    ) {
      conflict(
        "This reservation cannot be collected.",
      );
    }

    if (
      !credential ||
      credential.expiresAt <= now ||
      credential.invalidatedAt !== null ||
      credential.consumedAt !== null ||
      credential.verifiedAt === null ||
      credential.verifiedBy !== context.donorId ||
      credential.verifiedSessionId !== context.sessionId ||
      credential.verificationExpiresAt === null ||
      credential.verificationExpiresAt <= now
    ) {
      conflict(
        "Valid pickup verification is required.",
      );
    }

    const quantities = [
      listing.totalQuantity,
      listing.availableQuantity,
      listing.reservedQuantity,
      listing.collectedQuantity,
      listing.unavailableQuantity,
      claim.quantity,
    ];

    const reservedTotal = activeClaims.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );

    if (
      quantities.some(
        (value) =>
          !Number.isSafeInteger(value) ||
          value < 0,
      ) ||
      claim.quantity <= 0 ||
      listing.totalQuantity <= 0 ||
      listing.totalQuantity !==
        listing.availableQuantity +
        listing.reservedQuantity +
        listing.collectedQuantity +
        listing.unavailableQuantity ||
      reservedTotal !== listing.reservedQuantity ||
      claim.quantity > listing.reservedQuantity ||
      !activeClaims.some(
        (item) => item.id === claim.id,
      )
    ) {
      conflict(
        "Listing inventory requires reconciliation.",
      );
    }

    const nextReserved =
      listing.reservedQuantity - claim.quantity;

    const nextCollected =
      listing.collectedQuantity + claim.quantity;

    const completed =
      nextCollected === listing.totalQuantity &&
      nextReserved === 0;

    // Recheck time-sensitive authorization before writes.

    const collectedAt = new Date();

    if (
      listing.pickupDeadline <= collectedAt ||
      credential.expiresAt <= collectedAt ||
      credential.verificationExpiresAt <= collectedAt
    ) {
      conflict("Pickup authorization has expired.");
    }

    await tx.claim.update({
      where: {
        id: claim.id,
      },
      data: {
        status: "COLLECTED",
        collectedAt,
      },
    });

    const updatedListing =
      await tx.foodListing.update({
        where: {
          id: listing.id,
        },
        data: {
          reservedQuantity: nextReserved,
          collectedQuantity: nextCollected,
          ...(completed
            ? {
                status: "COMPLETED" as const,
                completedAt: collectedAt,
              }
            : {}),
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

    await tx.pickupVerification.update({
      where: {
        id: credential.id,
      },
      data: {
        consumedAt: collectedAt,
        codeCiphertext: null,
        verificationExpiresAt: null,
      },
    });

    const collection = await tx.collection.create({
      data: {
        claimId: claim.id,
        confirmedBy: context.donorId,
        quantity: claim.quantity,
        collectedAt,
      },
      select: {
        id: true,
        claimId: true,
        quantity: true,
        collectedAt: true,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.donorId,
      requestId: context.requestId,
      action: "COLLECTION_CONFIRMED",
      entityType: "CLAIM",
      entityId: claim.id,
      metadata: {
        listingId: listing.id,
        collectionId: collection.id,
        quantity: claim.quantity,
        listingCompleted: completed,
      },
    });

    const body = {
      success: true,
      data: {
        claimId: claim.id,
        status: "COLLECTED",
        collection: {
          ...collection,
          collectedAt:
            collection.collectedAt.toISOString(),
        },
        listing: updatedListing,
      },
    };

    await completeIdempotency(
      tx,
      idempotency.recordId,
      {
        resourceId: collection.id,
        status: 200,
        body,
      },
    );

    return {
      status: 200,
      body,
    };
  });
}
