import type { prisma } from "../../src/database/prisma.js";
import type { Prisma } from "../../src/generated/prisma/client.js";

/**
 * Compile-time regression checks.
 *
 * Verified by npm run typecheck:tests.
 * This file does not execute database operations.
 */

type IsAny<T> = 0 extends (1 & T) ? true : false;

export const clientIsAny:
  IsAny<typeof prisma> = false;

export const delegateIsAny:
  IsAny<typeof prisma.user> = false;

export const updateMethodIsAny:
  IsAny<typeof prisma.user.update> = false;

export const inputIsAny:
  IsAny<Prisma.UserUpdateInput> = false;

export const validUserUpdate = {
  accountStatus: "DISABLED",
} satisfies Prisma.UserUpdateInput;

export const invalidUserProperty = {
  // @ts-expect-error Unknown property must be rejected.
  status: "DISABLED",
} satisfies Prisma.UserUpdateInput;

export const invalidAccountStatus = {
  // @ts-expect-error Invalid enum value must be rejected.
  accountStatus: "INVALID_STATUS",
} satisfies Prisma.UserUpdateInput;
