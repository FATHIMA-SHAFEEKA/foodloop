import { authConfig } from "../../config/auth.js";
import { prisma } from "../../database/prisma.js";

import {
  hashSessionToken,
  isValidSessionToken,
} from "./session.service.js";

export interface AuthenticatedIdentity {
  readonly userId: string;
  readonly email: string;
  readonly role: "DONOR" | "RECEIVER";
  readonly sessionId: string;
}

export async function validateSession(
  token: unknown,
): Promise<AuthenticatedIdentity | null> {
  if (!isValidSessionToken(token)) {
    return null;
  }

  const tokenHash = hashSessionToken(token);

  const session = await prisma.session.findUnique({
    where: {
      tokenHash,
    },

    select: {
      id: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
      lastUsedAt: true,

      user: {
        select: {
          id: true,
          email: true,
          role: true,
          accountStatus: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  const now = new Date();

  const idleCutoff = new Date(
    now.getTime() -
      authConfig.sessionIdleLifetimeMs,
  );

  if (
    session.revokedAt !== null ||
    session.expiresAt <= now ||
    session.user.accountStatus !== "ACTIVE"
  ) {
    return null;
  }

  if (
    session.user.role !== "DONOR" &&
    session.user.role !== "RECEIVER"
  ) {
    return null;
  }

  const lastActivity =
    session.lastUsedAt ?? session.createdAt;

  if (lastActivity <= idleCutoff) {
    return null;
  }

  const activeSessionFilter = {
    id: session.id,
    revokedAt: null,

    expiresAt: {
      gt: now,
    },

    user: {
      is: {
        accountStatus: "ACTIVE" as const,
        role: session.user.role,
      },
    },

    OR: [
      {
        lastUsedAt: {
          gt: idleCutoff,
        },
      },
      {
        lastUsedAt: null,
        createdAt: {
          gt: idleCutoff,
        },
      },
    ],
  };

  const updated = await prisma.session.updateMany({
    where: {
      ...activeSessionFilter,

      AND: [
        {
          OR: [
            {
              lastUsedAt: null,
            },
            {
              lastUsedAt: {
                lt: now,
              },
            },
          ],
        },
      ],
    },

    data: {
      lastUsedAt: now,
    },
  });

  if (updated.count !== 1) {
    const currentSession =
      await prisma.session.findFirst({
        where: activeSessionFilter,

        select: {
          id: true,
        },
      });

    if (!currentSession) {
      return null;
    }
  }

  return Object.freeze({
    userId: session.user.id,
    email: session.user.email,
    role: session.user.role,
    sessionId: session.id,
  });
}