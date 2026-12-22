import { AppError } from "../../errors/app-error.js";

import {
  runTransaction,
  type TransactionClient,
} from "../../database/transaction.js";

import { prisma } from "../../database/prisma.js";

import {
  accountTokenConfig,
  generateAccountToken,
  hashAccountToken,
  isAccountToken,
  isAccountTokenUsable,
} from "./account-token.service.js";

export type TokenPurpose =
  | "EMAIL_VERIFICATION"
  | "PASSWORD_RESET";

function invalidToken(): AppError {
  return new AppError({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message: "This account security link is invalid or expired.",
  });
}

export async function lockAccount(
  tx: TransactionClient,
  userId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id
    FROM users
    WHERE id = ${userId}
    FOR UPDATE
  `;

  if (rows.length !== 1) {
    throw invalidToken();
  }
}

export async function issueAccountToken(
  userId: string,
  purpose: TokenPurpose,
  transaction?: TransactionClient,
) {
  const operation = async (tx: TransactionClient) => {
    await lockAccount(tx, userId);

    const account = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        accountStatus: true,
        emailVerifiedAt: true,
      },
    });

    if (!account || account.accountStatus !== "ACTIVE") {
      return null;
    }

    if (
      purpose === "EMAIL_VERIFICATION" &&
      account.emailVerifiedAt !== null
    ) {
      return null;
    }

    const now = new Date();

    // Limit repeated issuance for the same account.
    const recent = await tx.accountToken.findFirst({
      where: {
        userId,
        purpose,
        createdAt: {
          gt: new Date(now.getTime() - 60_000),
        },
      },
      select: { id: true },
    });

    if (recent) {
      return null;
    }

    const lifetime =
      purpose === "EMAIL_VERIFICATION"
        ? accountTokenConfig.emailVerificationLifetimeMs
        : accountTokenConfig.passwordResetLifetimeMs;

    const { token, tokenHash } = generateAccountToken();

    await tx.accountToken.updateMany({
      where: {
        userId,
        purpose,
        consumedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: now,
      },
    });

    const record = await tx.accountToken.create({
      data: {
        userId,
        purpose,
        tokenHash,
        expiresAt: new Date(now.getTime() + lifetime),
      },
      select: {
        id: true,
        expiresAt: true,
      },
    });

    return {
      id: record.id,
      email: account.email,
      token,
      expiresAt: record.expiresAt,
    };
  };

  return transaction
    ? operation(transaction)
    : runTransaction(operation);
}

export async function consumeAccountToken<T>(
  token: string,
  purpose: TokenPurpose,
  operation: (
    tx: TransactionClient,
    userId: string,
    now: Date,
  ) => Promise<T>,
): Promise<T> {
  if (!isAccountToken(token)) {
    throw invalidToken();
  }

  const tokenHash = hashAccountToken(token);

  const candidate = await prisma.accountToken.findUnique({
    where: { tokenHash },
    select: {
      userId: true,
      purpose: true,
    },
  });

  if (!candidate || candidate.purpose !== purpose) {
    throw invalidToken();
  }

  return runTransaction(async (tx) => {
    await lockAccount(tx, candidate.userId);

    const now = new Date();

    const account = await tx.user.findUnique({
      where: { id: candidate.userId },
      select: { accountStatus: true },
    });

    const record = await tx.accountToken.findUnique({
      where: { tokenHash },
    });

    if (
      !account ||
      account.accountStatus !== "ACTIVE" ||
      !record ||
      record.userId !== candidate.userId ||
      record.purpose !== purpose ||
      !isAccountTokenUsable(record, now)
    ) {
      throw invalidToken();
    }

    const consumed = await tx.accountToken.updateMany({
      where: {
        id: record.id,
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        consumedAt: now,
      },
    });

    if (consumed.count !== 1) {
      throw invalidToken();
    }

    return operation(tx, record.userId, now);
  });
}
export async function assertUsableAccountToken(
  token: string,
  purpose: TokenPurpose,
): Promise<void> {
  if (!isAccountToken(token)) {
    throw invalidToken();
  }

  const record = await prisma.accountToken.findUnique({
    where: {
      tokenHash: hashAccountToken(token),
    },
    select: {
      purpose: true,
      expiresAt: true,
      consumedAt: true,
      invalidatedAt: true,
      user: {
        select: {
          accountStatus: true,
        },
      },
    },
  });

  if (
    !record ||
    record.purpose !== purpose ||
    record.user.accountStatus !== "ACTIVE" ||
    !isAccountTokenUsable(record, new Date())
  ) {
    throw invalidToken();
  }
}
