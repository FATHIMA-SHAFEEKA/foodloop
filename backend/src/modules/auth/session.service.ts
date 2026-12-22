import type { TransactionClient } from "../../database/transaction.js";

import {
  createHash,
  randomBytes,
} from "node:crypto";

import { authConfig } from
  "../../config/auth.js";

import { prisma } from
  "../../database/prisma.js";

import type { CreatedSession } from
  "./auth.types.js";

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isValidSessionToken(
  token: unknown,
): token is string {
  return (
    typeof token === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(token)
  );
}

export function hashSessionToken(
  token: string,
): string {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export async function createSession(
  userId: string,
  tx?: TransactionClient,
): Promise<CreatedSession> {
  const token = generateSessionToken();

  const tokenHash = hashSessionToken(token);

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() +
      authConfig.sessionAbsoluteLifetimeMs,
  );

  const session = await (tx ?? prisma).session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      lastUsedAt: now,
    },

    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    id: session.id,
    token,
    expiresAt: session.expiresAt,
  };
}