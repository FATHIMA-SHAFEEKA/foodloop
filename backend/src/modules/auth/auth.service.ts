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
    const account = await prisma.user.create({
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

    return account;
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

export async function authenticateCredentials(
  input: LoginInput,
): Promise<AuthenticatedUser> {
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
    id: account.id,
    email: account.email,
    role: account.role,
  };
}