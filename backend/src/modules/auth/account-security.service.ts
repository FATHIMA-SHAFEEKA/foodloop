import { prisma } from "../../database/prisma.js";

import {
  runTransaction,
  type TransactionClient,
} from "../../database/transaction.js";

import { authConfig } from "../../config/auth.js";
import { AppError } from "../../errors/app-error.js";
import { recordAuditEvent } from "../../utils/audit.js";


import {
  hashPassword,
  verifyPassword,
} from "./password.service.js";

import {

  consumeAccountToken,
  assertUsableAccountToken,
  lockAccount,

} from "./account-token.repository.js";

import {
  enqueueAccountEmailJob,
} from "../email/email-job.repository.js";

const genericRecoveryMessage =
  "If the account is eligible, an email will be sent with further instructions.";

function invalidCredentials(): AppError {
  return new AppError({
    statusCode: 401,
    code: "INVALID_CREDENTIALS",
    message: "Account verification failed.",
  });
}

function validateNewPassword(password: string): void {
  if (
    password.length < authConfig.passwordMinLength ||
    password.length > authConfig.passwordMaxLength
  ) {
    throw new AppError({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "The new password does not meet the password requirements.",
    });
  }
}

export async function requestEmailVerification(
  userId: string,
) {
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      accountStatus: true,
      emailVerifiedAt: true,
    },
  });

  if (
    account?.accountStatus === "ACTIVE" &&
    account.emailVerifiedAt === null
  ) {
    await enqueueAccountEmailJob({
      kind: "EMAIL_VERIFICATION",
      email: account.email,
      userId: account.id,
    });
  }

  return {
    message: genericRecoveryMessage,
  };
}

export async function verifyAccountEmail(
  token: string,
  requestId?: string,
) {
  return consumeAccountToken(
    token,
    "EMAIL_VERIFICATION",
    async (tx, userId, now) => {
      const account = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { emailVerifiedAt: true },
      });

      if (account.emailVerifiedAt === null) {
        await tx.user.update({
          where: { id: userId },
          data: {
            emailVerifiedAt: now,
          },
        });

        await recordAuditEvent(tx, {
          actorId: userId,
          action: "EMAIL_VERIFIED",
          entityType: "USER",
          entityId: userId,
          requestId,
        });
      }

      await tx.accountToken.updateMany({
        where: {
          userId,
          purpose: "EMAIL_VERIFICATION",
          consumedAt: null,
          invalidatedAt: null,
        },
        data: {
          invalidatedAt: now,
        },
      });

      return {
        emailVerified: true,
      };
    },
  );
}

export async function requestPasswordRecovery(
  email: string,
) {
  // The public API performs the same queue insertion
  // whether or not the account exists.
  await enqueueAccountEmailJob({
    kind: "PASSWORD_RECOVERY",
    email,
  });

  return {
    message: genericRecoveryMessage,
  };
}

async function updateAccountPassword(
  tx: TransactionClient,
  userId: string,
  passwordHash: string,
  now: Date,
  action: "PASSWORD_RESET" | "PASSWORD_CHANGED",
  requestId?: string,
) {
  const account = await tx.user.update({
    where: { id: userId },
    data: {
      passwordHash,
    },
    select: {
      email: true,
    },
  });

  const revoked = await tx.session.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: now,
    },
  });

  await tx.accountToken.updateMany({
    where: {
      userId,
      purpose: "PASSWORD_RESET",
      consumedAt: null,
      invalidatedAt: null,
    },
    data: {
      invalidatedAt: now,
    },
  });

  await recordAuditEvent(tx, {
    actorId: userId,
    action,
    entityType: "USER",
    entityId: userId,
    requestId,
    metadata: {
      revokedSessions: revoked.count,
    },
  });

  await enqueueAccountEmailJob({
    kind: "PASSWORD_CHANGED",
    email: account.email,
    userId,
  }, tx);

  return account;
}

export async function resetAccountPassword(
  token: string,
  newPassword: string,
  requestId?: string,
) {
  validateNewPassword(newPassword);

  await assertUsableAccountToken(
    token,
    "PASSWORD_RESET",
  );

  const passwordHash = await hashPassword(
    newPassword,
  );

  await consumeAccountToken(
    token,
    "PASSWORD_RESET",
    async (tx, userId, now) => {
      return updateAccountPassword(
        tx,
        userId,
        passwordHash,
        now,
        "PASSWORD_RESET",
        requestId,
      );
    },
  );



  return {
    passwordUpdated: true,
    requiresLogin: true,
  };
}

export async function changeAccountPassword(
  userId: string,
  sessionId: string,
  currentPassword: string,
  newPassword: string,
  requestId?: string,
) {
  validateNewPassword(newPassword);

  if (currentPassword === newPassword) {
    throw new AppError({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "Choose a password different from your current password.",
    });
  }

  const snapshot = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      passwordHash: true,
      accountStatus: true,
    },
  });

  if (
    !snapshot ||
    snapshot.accountStatus !== "ACTIVE" ||
    !(await verifyPassword(
      currentPassword,
      snapshot.passwordHash,
    ))
  ) {
    throw invalidCredentials();
  }

  const passwordHash = await hashPassword(
    newPassword,
  );

  await runTransaction(async (tx) => {
    await lockAccount(tx, userId);

    const now = new Date();

    const current = await tx.user.findUnique({
      where: { id: userId },
      select: {
        passwordHash: true,
        accountStatus: true,
      },
    });

    if (
      !current ||
      current.accountStatus !== "ACTIVE" ||
      current.passwordHash !== snapshot.passwordHash
    ) {
      throw invalidCredentials();
    }

    const session = await tx.session.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        createdAt: true,
        lastUsedAt: true,
      },
    });

    if (!session) {
      throw invalidCredentials();
    }

    const lastActivity =
      session.lastUsedAt ?? session.createdAt;

    if (
      now.getTime() - lastActivity.getTime() >=
      authConfig.sessionIdleLifetimeMs
    ) {
      throw invalidCredentials();
    }

    return updateAccountPassword(
      tx,
      userId,
      passwordHash,
      now,
      "PASSWORD_CHANGED",
      requestId,
    );
  });



  return {
    passwordUpdated: true,
    requiresLogin: true,
  };
}
