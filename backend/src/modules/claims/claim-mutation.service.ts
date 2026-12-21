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

import {
  createPickupCredential,
} from "../pickup/pickup-crypto.js";

import type {
  CreateClaimInput,
} from "./claim.schemas.js";

type ClaimContext = {
  receiverId: string;
  requestKey: string;
  requestId?: string | undefined;
};

type CancelClaimContext = ClaimContext & {
  claimId: string;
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
    message: "Requested resource not found.",
  });
}

async function requireActiveReceiver(
  tx: TransactionClient,
  receiverId: string,
): Promise<void> {
  const receiver = await tx.user.findFirst({
    where: {
      id: receiverId,
      role: "RECEIVER",
      accountStatus: "ACTIVE",
    },
    select: { id: true },
  });

  if (!receiver) {
    throw new AppError({
      statusCode: 403,
      code: "FORBIDDEN",
      message: "This account cannot manage reservations.",
    });
  }
}

function requireActiveListing(
  listing: {
    status: string;
    pickupDeadline: Date;
  },
  now: Date,
): void {
  if (
    listing.status !== "ACTIVE" ||
    listing.pickupDeadline <= now
  ) {
    conflict("This food listing is no longer available.");
  }
}

function assertInventory(
  listing: {
    totalQuantity: number;
    availableQuantity: number;
    reservedQuantity: number;
    collectedQuantity: number;
    unavailableQuantity: number;
  },
): void {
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
    listing.totalQuantity !==
      listing.availableQuantity +
      listing.reservedQuantity +
      listing.collectedQuantity +
      listing.unavailableQuantity
  ) {
    conflict("Listing inventory requires reconciliation.");
  }
}

export async function createClaim(
  context: ClaimContext,
  input: CreateClaimInput,
) {
  const operation = "CLAIM_CREATE";

  if (
    !Number.isSafeInteger(input.quantity) ||
    input.quantity < 1 ||
    input.acknowledged !== true
  ) {
    throw new AppError({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "A valid quantity and acknowledgement are required.",
    });
  }

  return runTransaction(async (tx) => {
    await requireActiveReceiver(
      tx,
      context.receiverId,
    );

    const idempotency = await acquireIdempotency(tx, {
      userId: context.receiverId,
      operation,
      requestKey: context.requestKey,
      requestHash: createRequestFingerprint(
        operation,
        input.listingId,
        input,
      ),
    });

    if (idempotency.kind === "replay") {
      const ownedClaim = await tx.claim.findFirst({
        where: {
          id: idempotency.resultReference ?? "",
          receiverId: context.receiverId,
          listingId: input.listingId,
        },
        select: { id: true },
      });

      if (!ownedClaim) {
        notFound();
      }

      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    await lockFoodListing(tx, input.listingId);

    const listing = await tx.foodListing.findUnique({
      where: { id: input.listingId },
    });

    if (!listing) {
      notFound();
    }

    const now = new Date();

    requireActiveListing(listing, now);
    assertInventory(listing);

    const donor = await tx.user.findFirst({
      where: {
        id: listing.donorId,
        role: "DONOR",
        accountStatus: "ACTIVE",
      },
      select: { id: true },
    });

    const category = await tx.category.findFirst({
      where: {
        id: listing.categoryId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!donor || !category) {
      conflict("This food listing is no longer available.");
    }

    const activeClaims = await lockReservedClaims(
      tx,
      listing.id,
    );

    const reservedTotal = activeClaims.reduce(
      (sum, claim) => sum + claim.quantity,
      0,
    );

    if (reservedTotal !== listing.reservedQuantity) {
      conflict("Listing inventory requires reconciliation.");
    }

    const existingClaim = await tx.claim.findFirst({
      where: {
        listingId: listing.id,
        receiverId: context.receiverId,
        status: "RESERVED",
      },
      select: { id: true },
    });

    if (existingClaim) {
      conflict(
        "You already have an active reservation for this listing.",
      );
    }

    if (input.quantity > listing.availableQuantity) {
      conflict("Insufficient available food portions.");
    }

    const claim = await tx.claim.create({
      data: {
        listingId: listing.id,
        receiverId: context.receiverId,
        quantity: input.quantity,
        status: "RESERVED",
        reservedAt: now,
        acknowledgedAt: now,
      },
      select: {
        id: true,
        listingId: true,
        quantity: true,
        status: true,
      },
    });

    await tx.foodListing.update({
      where: { id: listing.id },
      data: {
        availableQuantity: {
          decrement: input.quantity,
        },
        reservedQuantity: {
          increment: input.quantity,
        },
      },
    });

    const credential = createPickupCredential(
      claim.id,
    );

    await tx.pickupVerification.create({
      data: {
        claimId: claim.id,
        codeHash: credential.codeHash,
        codeCiphertext: new Uint8Array(credential.codeCiphertext),
        keyVersion: credential.keyVersion,
        expiresAt: listing.pickupDeadline,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.receiverId,
      requestId: context.requestId,
      action: "CLAIM_CREATED",
      entityType: "CLAIM",
      entityId: claim.id,
      metadata: {
        listingId: listing.id,
        quantity: claim.quantity,
      },
    });

    const body = {
      success: true,
      data: claim,
    };

    await completeIdempotency(
      tx,
      idempotency.recordId,
      {
        resourceId: claim.id,
        status: 201,
        body,
      },
    );

    return { status: 201, body };
  });
}

export async function cancelClaim(
  context: CancelClaimContext,
) {
  const operation = "CLAIM_CANCEL";

  return runTransaction(async (tx) => {
    await requireActiveReceiver(
      tx,
      context.receiverId,
    );

    const idempotency = await acquireIdempotency(tx, {
      userId: context.receiverId,
      operation,
      requestKey: context.requestKey,
      requestHash: createRequestFingerprint(
        operation,
        context.claimId,
        {},
      ),
    });

    const preliminaryClaim = await tx.claim.findFirst({
      where: {
        id: context.claimId,
        receiverId: context.receiverId,
      },
      select: { listingId: true },
    });

    if (!preliminaryClaim) {
      notFound();
    }

    await lockFoodListing(
      tx,
      preliminaryClaim.listingId,
    );

    const listing = await tx.foodListing.findUnique({
      where: { id: preliminaryClaim.listingId },
    });

    if (!listing) {
      notFound();
    }

    const activeClaims = await lockReservedClaims(
      tx,
      listing.id,
    );

    const claim = await tx.claim.findFirst({
      where: {
        id: context.claimId,
        receiverId: context.receiverId,
        listingId: listing.id,
      },
    });

    if (!claim) {
      notFound();
    }

    if (idempotency.kind === "replay") {
      return {
        status: idempotency.responseStatus,
        body: idempotency.responseBody,
      };
    }

    const now = new Date();

    requireActiveListing(listing, now);
    assertInventory(listing);

    if (claim.status !== "RESERVED") {
      conflict("This reservation cannot be cancelled.");
    }

    const reservedTotal = activeClaims.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );

    if (
      reservedTotal !== listing.reservedQuantity ||
      claim.quantity > listing.reservedQuantity ||
      !activeClaims.some(
        (item) => item.id === claim.id,
      )
    ) {
      conflict("Listing inventory requires reconciliation.");
    }

    const updated = await tx.claim.update({
      where: { id: claim.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
      },
      select: {
        id: true,
        listingId: true,
        quantity: true,
        status: true,
        cancelledAt: true,
      },
    });

    await tx.foodListing.update({
      where: { id: listing.id },
      data: {
        availableQuantity: {
          increment: claim.quantity,
        },
        reservedQuantity: {
          decrement: claim.quantity,
        },
      },
    });

    await tx.pickupVerification.updateMany({
      where: {
        claimId: claim.id,
        consumedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: now,
        codeCiphertext: null,
        verificationExpiresAt: null,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.receiverId,
      requestId: context.requestId,
      action: "CLAIM_CANCELLED",
      entityType: "CLAIM",
      entityId: claim.id,
      metadata: {
        listingId: listing.id,
        quantity: claim.quantity,
        reason: "RECEIVER_CANCELLED",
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
        resourceId: claim.id,
        status: 200,
        body,
      },
    );

    return { status: 200, body };
  });
}
