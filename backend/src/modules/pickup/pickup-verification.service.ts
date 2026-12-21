import { authConfig } from "../../config/auth.js";
import {
  runTransaction,
  lockFoodListing,
  lockReservedClaims,
} from "../../database/transaction.js";

import { AppError } from "../../errors/app-error.js";

import {
  recordAuditEvent,
} from "../../utils/audit.js";

import {
  matchesPickupCode,
} from "./pickup-crypto.js";

import type {
  VerifyPickupInput,
} from "./pickup.schemas.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const VERIFICATION_DURATION_MS = 5 * 60 * 1000;

type VerificationContext = {
  donorId: string;
  sessionId: string;
  requestId?: string | undefined;
};

function notFound(): never {
  throw new AppError({
    statusCode: 404,
    code: "NOT_FOUND",
    message: "Reservation not found.",
  });
}

function unavailable(): never {
  throw new AppError({
    statusCode: 409,
    code: "CONFLICT",
    message: "Pickup verification is unavailable.",
  });
}

export async function verifyPickup(
  context: VerificationContext,
  input: VerifyPickupInput,
) {
  const result = await runTransaction(async (tx) => {
    const preliminary = await tx.claim.findFirst({
      where: {
        id: input.claimId,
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

    await lockReservedClaims(
      tx,
      preliminary.listingId,
    );

    const claim = await tx.claim.findFirst({
      where: {
        id: input.claimId,
        listingId: preliminary.listingId,
        listing: {
          donorId: context.donorId,
        },
      },
      select: {
        id: true,
        quantity: true,
        status: true,
        listing: {
          select: {
            id: true,
            status: true,
            pickupDeadline: true,
          },
        },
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
        expiresAt: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });

    if (
      !session ||
      now.getTime() -
        (session.lastUsedAt ?? session.createdAt).getTime() >=
        authConfig.sessionIdleLifetimeMs
    ) {
      throw new AppError({
        statusCode: 401,
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      });
    }

    const credential = claim.pickupVerification;

    if (
      claim.status !== "RESERVED" ||
      claim.listing.status !== "ACTIVE" ||
      claim.listing.pickupDeadline <= now ||
      !credential ||
      credential.expiresAt <= now ||
      credential.invalidatedAt !== null ||
      credential.consumedAt !== null
    ) {
      unavailable();
    }

    // Check listing-wide restrictions while
    // holding the parent listing lock.

    const lockedCredential =
      await tx.pickupVerification.findFirst({
        where: {
          claim: {
            listingId: claim.listing.id,
          },
          lockedUntil: {
            gt: now,
          },
        },
        select: {
          id: true,
        },
      });

    if (lockedCredential) {
      return {
        kind: "locked",
      } as const;
    }

    const windowStart = new Date(
      now.getTime() - LOCK_DURATION_MS,
    );

    const recentFailures =
      await tx.auditLog.count({
        where: {
          actorId: context.donorId,
          action: "PICKUP_VERIFICATION_FAILED",
          entityType: "FOOD_LISTING",
          entityId: claim.listing.id,
          createdAt: {
            gt: windowStart,
          },
        },
      });

    if (recentFailures >= MAX_FAILED_ATTEMPTS) {
      return {
        kind: "locked",
      } as const;
    }

    const correct = matchesPickupCode(
      claim.id,
      input.code,
      credential.codeHash,
    );

    if (!correct) {
      const failures = recentFailures + 1;

      await tx.pickupVerification.update({
        where: {
          id: credential.id,
        },
        data: {
          failedAttempts: failures,
          lockedUntil:
            failures >= MAX_FAILED_ATTEMPTS
              ? new Date(
                  now.getTime() +
                  LOCK_DURATION_MS,
                )
              : null,

          verifiedAt: null,
          verifiedBy: null,
          verifiedSessionId: null,
          verificationExpiresAt: null,
        },
      });

      await recordAuditEvent(tx, {
        actorId: context.donorId,
        requestId: context.requestId,
        action: "PICKUP_VERIFICATION_FAILED",
        entityType: "FOOD_LISTING",
        entityId: claim.listing.id,
        metadata: {
          claimId: claim.id,
        },
      });

      return {
        kind:
          failures >= MAX_FAILED_ATTEMPTS
            ? "locked"
            : "invalid",
      } as const;
    }

    const verificationExpiresAt = new Date(
      Math.min(
        now.getTime() + VERIFICATION_DURATION_MS,
        credential.expiresAt.getTime(),
        claim.listing.pickupDeadline.getTime(),
        session.expiresAt.getTime(),
        (session.lastUsedAt ?? session.createdAt).getTime() +
          authConfig.sessionIdleLifetimeMs,
      ),
    );

    await tx.pickupVerification.update({
      where: {
        id: credential.id,
      },
      data: {
        verifiedAt: now,
        verifiedBy: context.donorId,
        verifiedSessionId: context.sessionId,
        verificationExpiresAt,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });

    await recordAuditEvent(tx, {
      actorId: context.donorId,
      requestId: context.requestId,
      action: "PICKUP_VERIFIED",
      entityType: "CLAIM",
      entityId: claim.id,
      metadata: {
        listingId: claim.listing.id,
      },
    });

    return {
      kind: "verified",
      data: {
        claimId: claim.id,
        quantity: claim.quantity,
        verifiedAt: now.toISOString(),
        verificationExpiresAt:
          verificationExpiresAt.toISOString(),
      },
    } as const;
  });

  // Throw only after the transaction commits.
  // Failed-attempt records must not roll back.

  if (result.kind === "locked") {
    throw new AppError({
      statusCode: 429,
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many verification attempts. Try again later.",
    });
  }

  if (result.kind === "invalid") {
    throw new AppError({
      statusCode: 400,
      code: "PICKUP_VERIFICATION_FAILED",
      message: "Pickup verification failed.",
    });
  }

  return result.data;
}
