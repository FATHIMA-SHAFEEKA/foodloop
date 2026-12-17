import { prisma } from "./prisma.js";

import type { Prisma } from "../generated/prisma/client.js";

import { AppError } from "../errors/app-error.js";

export type TransactionClient =
  Prisma.TransactionClient;

const MAX_ATTEMPTS = 3;

function isRetryable(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error)
  ) {
    return false;
  }

  return error.code === "P2034";
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export async function runTransaction<T>(
  operation: (
    tx: TransactionClient,
  ) => Promise<T>,
): Promise<T> {
  for (
    let attempt = 1;
    attempt <= MAX_ATTEMPTS;
    attempt++
  ) {
    try {
      return await prisma.$transaction(
        operation,
        {
          isolationLevel: "ReadCommitted",
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      if (!isRetryable(error)) {
        throw error;
      }

      if (attempt === MAX_ATTEMPTS) {
        throw new AppError({
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          message:
            "The operation could not be completed. Please retry.",
        });
      }

      const backoff =
        50 * 2 ** (attempt - 1);

      const jitter =
        Math.floor(Math.random() * 50);

      await delay(backoff + jitter);
    }
  }

  throw new AppError({
    statusCode: 503,
    code: "SERVICE_UNAVAILABLE",
    message: "Transaction attempts exhausted.",
  });
}

export async function lockFoodListing(
  tx: TransactionClient,
  listingId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{ id: string }>
  >`
    SELECT id
    FROM food_listings
    WHERE id = ${listingId}
    FOR UPDATE
  `;

  if (rows.length !== 1) {
    throw new AppError({
      statusCode: 404,
      code: "NOT_FOUND",
      message: "Food listing not found.",
    });
  }
}


/**
 * Caller must hold the parent listing lock.
 * Acquire claim locks in ascending ID order.
 */
export async function lockReservedClaims(
  tx: TransactionClient,
  listingId: string,
): Promise<Array<{ id: string; quantity: number }>> {
  const candidates = await tx.claim.findMany({
    where: {
      listingId,
      status: "RESERVED",
    },
    select: { id: true },
    orderBy: { id: "asc" },
  });

  const claims: Array<{
    id: string;
    quantity: number;
  }> = [];

  for (const candidate of candidates) {
    const rows = await tx.$queryRaw<
      Array<{ id: string; quantity: number | bigint }>
    >`
      SELECT id, quantity
      FROM claims
      WHERE id = ${candidate.id}
        AND listing_id = ${listingId}
        AND status = 'RESERVED'
      FOR UPDATE
    `;

    const claim = rows[0];

    if (rows.length !== 1 || !claim) {
      throw new AppError({
        statusCode: 409,
        code: "CONFLICT",
        message:
          "Reservation state changed. Please retry.",
      });
    }

    const quantity = Number(claim.quantity);

    if (
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      throw new AppError({
        statusCode: 409,
        code: "CONFLICT",
        message: "Reservation quantity requires reconciliation.",
      });
    }

    claims.push({
      id: claim.id,
      quantity,
    });
  }

  return claims;
}
