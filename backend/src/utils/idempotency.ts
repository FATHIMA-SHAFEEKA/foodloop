import {
  createHash,
  randomUUID,
} from "node:crypto";

import type { Prisma } from "../generated/prisma/client.js";

import type {
  TransactionClient,
} from "../database/transaction.js";

import { AppError } from "../errors/app-error.js";

const RETENTION_MS =
  24 * 60 * 60 * 1000;

export type IdempotencyScope = {
  userId: string;
  operation: string;
  requestKey: string;
  requestHash: string;
};

type ReplayResult = {
  kind: "replay";
  responseStatus: number;
  responseBody: Prisma.JsonValue;
  resultReference: string | null;
};

type NewResult = {
  kind: "new";
  recordId: string;
};

function canonicalize(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) =>
          a < b ? -1 : a > b ? 1 : 0,
        )
        .map(([key, item]) => [
          key,
          canonicalize(item),
        ]),
    );
  }

  return value;
}

export function createRequestFingerprint(
  operation: string,
  resourceId: string | null,
  payload: unknown,
): string {
  const normalized = canonicalize({
    operation,
    resourceId,
    payload,
  });

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

export function requireIdempotencyKey(
  value: string | undefined,
): string {
  if (
    !value ||
    !/^[A-Za-z0-9_-]{16,128}$/.test(value)
  ) {
    throw new AppError({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message:
        "A valid Idempotency-Key header is required.",
    });
  }

  return value;
}

export async function acquireIdempotency(
  tx: TransactionClient,
  scope: IdempotencyScope,
): Promise<ReplayResult | NewResult> {
  const candidateId = randomUUID();
  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + RETENTION_MS,
  );

  await tx.$executeRaw`
    INSERT INTO idempotency_keys (
      id,
      user_id,
      request_key,
      operation,
      request_hash,
      created_at,
      expires_at
    )
    VALUES (
      ${candidateId},
      ${scope.userId},
      ${scope.requestKey},
      ${scope.operation},
      ${scope.requestHash},
      ${now},
      ${expiresAt}
    )
    ON DUPLICATE KEY UPDATE
      id = id
  `;

  const record =
    await tx.idempotencyKey.findUniqueOrThrow({
      where: {
        userId_operation_requestKey: {
          userId: scope.userId,
          operation: scope.operation,
          requestKey: scope.requestKey,
        },
      },
    });

  if (record.id === candidateId) {
    return {
      kind: "new",
      recordId: record.id,
    };
  }

  if (
    record.requestHash !== scope.requestHash
  ) {
    throw new AppError({
      statusCode: 409,
      code: "CONFLICT",
      message:
        "This idempotency key belongs to a different request.",
    });
  }

  if (record.expiresAt <= new Date()) {
    throw new AppError({
      statusCode: 409,
      code: "CONFLICT",
      message:
        "This request key has expired. Reconcile the resource before submitting again.",
    });
  }

  if (
    record.responseStatus === null ||
    record.responseBody === null
  ) {
    throw new AppError({
      statusCode: 409,
      code: "CONFLICT",
      message:
        "The previous request result is unavailable.",
    });
  }

  return {
    kind: "replay",
    responseStatus: record.responseStatus,
    responseBody: record.responseBody,
    resultReference: record.resultReference,
  };
}

export async function completeIdempotency(
  tx: TransactionClient,
  recordId: string,
  result: {
    resourceId: string;
    status: number;
    body: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.idempotencyKey.update({
    where: {
      id: recordId,
    },
    data: {
      resultReference: result.resourceId,
      responseStatus: result.status,
      responseBody: result.body,
    },
  });
}
