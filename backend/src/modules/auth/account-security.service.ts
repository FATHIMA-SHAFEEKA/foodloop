import { prisma } from "../../database/prisma.js";

import {
  runTransaction,
  type TransactionClient,
} from "../../database/transaction.js";

import { authConfig } from "../../config/auth.js";
import { AppError } from "../../errors/app-error.js";
import { recordAuditEvent } from "../../utils/audit.js";
import { logger } from "../../utils/logger.js";

import {
  hashPassword,
  verifyPassword,
} from "./password.service.js";

import {
  issueAccountToken,
  consumeAccountToken,
  assertUsableAccountToken,
  lockAccount,
  type TokenPurpose,
} from "./account-token.repository.js";

import {
  emailConfig,
  emailTransport,
  type EmailMessage,
} from "../email/email.service.js";

import {
  buildVerificationEmail,
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
} from "../email/email.templates.js";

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

async function deliverEmail(
  message: EmailMessage,
): Promise<boolean> {
  try {
    await emailTransport.send(message);
    return true;
  } catch {
    // Never log message content, email links or SMTP credentials.
    logger.warn("Account security email delivery failed.");
    return false;
  }
}

async function sendAccountToken(
  userId: string,
  purpose: TokenPurpose,
): Promise<void> {
  const issued = await issueAccountToken(
    userId,
    purpose,
  );

  if (!issued) {
    return;
  }

  const message =
    purpose === "EMAIL_VERIFICATION"
      ? buildVerificationEmail(
          issued.email,
          issued.token,
          emailConfig.publicOrigin,
        )
      : buildPasswordResetEmail(
          issued.email,
          issued.token,
          emailConfig.publicOrigin,
        );

  await deliverEmail(message);
}

export async function requestEmailVerification(
  userId: string,
) {
  await sendAccountToken(
    userId,
    "EMAIL_VERIFICATION",
  );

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
  const account = await prisma.user.findUnique({
    where: {
      email: email.trim().toLowerCase(),
    },
    select: {
      id: true,
      accountStatus: true,
    },
  });

  if (account?.accountStatus === "ACTIVE") {
    await sendAccountToken(
      account.id,
      "PASSWORD_RESET",
    );
  }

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

  const account = await consumeAccountToken(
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

  await deliverEmail(
    buildPasswordChangedEmail(account.email),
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

  const account = await runTransaction(async (tx) => {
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

  await deliverEmail(
    buildPasswordChangedEmail(account.email),
  );

  return {
    passwordUpdated: true,
    requiresLogin: true,
  };
}