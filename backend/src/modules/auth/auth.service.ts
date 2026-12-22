import {
  enqueueAccountEmailJob,
} from "../email/email-job.repository.js";

import { runTransaction } from "../../database/transaction.js";
import { lockAccount } from "./account-token.repository.js";
import { createSession } from "./session.service.js";

import { prisma } from "../../database/prisma.js";

import { Prisma } from
  "../../generated/prisma/client.js";

import { AppError } from "../../errors/app-error.js";

import type {
  RegisterInput,
  LoginInput,
} from "./auth.schemas.js";

import {
  hashPassword,
  verifyPassword,
} from "./password.service.js";

import type { AuthenticatedUser } from
  "./auth.types.js";

export async function registerAccount(
  input: RegisterInput,
) {
  const passwordHash = await hashPassword(
    input.password,
  );

  try {
    return await runTransaction(async (tx) => {
      const account = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: input.role,

          profile: {
            create: {
              displayName: input.displayName,
              phone: input.phone ?? null,
              organizationName:
                input.organizationName ?? null,
              organizationType:
                input.organizationType ?? null,
            },
          },
        },

        select: {
          id: true,
          email: true,
          role: true,

          profile: {
            select: {
              displayName: true,
              phone: true,
              organizationName: true,
              organizationType: true,
            },
          },
        },
      });

      await enqueueAccountEmailJob({
        kind: "EMAIL_VERIFICATION",
        email: account.email,
        userId: account.id,
      }, tx);

      return account;
    });
  } catch (error) {
    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError({
        statusCode: 409,
        code: "ACCOUNT_CONFLICT",
        message:
          "An account could not be created with the submitted information.",
      });
    }

    throw error;
  }
}

const dummyPasswordHash = await hashPassword(
  "FoodLoop-Internal-Dummy-Password",
);

async function validateCredentialSnapshot(
  input: LoginInput,
) {
  const account = await prisma.user.findUnique({
    where: {
      email: input.email,
    },

    select: {
      id: true,
      email: true,
      role: true,
      passwordHash: true,
      accountStatus: true,
    },
  });

  const passwordHash =
    account?.passwordHash ?? dummyPasswordHash;

  const passwordMatches = await verifyPassword(
    input.password,
    passwordHash,
  );

  if (
    !account ||
    !passwordMatches ||
    account.accountStatus !== "ACTIVE"
  ) {
    throw new AppError({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    });
  }

  return {
    user: {
      id: account.id,
      email: account.email,
      role: account.role,
    },
    passwordHash: account.passwordHash,
  };
}

export async function authenticateCredentials(
  input: LoginInput,
): Promise<AuthenticatedUser> {
  const snapshot = await validateCredentialSnapshot(input);
  return snapshot.user;
}

export async function authenticateAndCreateSession(
  input: LoginInput,
) {
  const snapshot = await validateCredentialSnapshot(input);

  return runTransaction(async (tx) => {
    await lockAccount(tx, snapshot.user.id);

    const current = await tx.user.findUnique({
      where: {
        id: snapshot.user.id,
      },
      select: {
        id: true,
        email: true,
        role: true,
        accountStatus: true,
        passwordHash: true,
      },
    });

    if (
      !current ||
      current.accountStatus !== "ACTIVE" ||
      current.passwordHash !== snapshot.passwordHash ||
      current.email !== snapshot.user.email
    ) {
      throw new AppError({
        statusCode: 401,
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }

    const session = await createSession(
      current.id,
      tx,
    );

    const user: AuthenticatedUser = {
      id: current.id,
      email: current.email,
      role: current.role,
    };

    return {
      user,
      session,
    };
  });
}
