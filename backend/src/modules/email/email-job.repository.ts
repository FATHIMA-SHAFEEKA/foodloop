import { randomUUID } from "node:crypto";

import { prisma } from "../../database/prisma.js";

import type {
  TransactionClient,
} from "../../database/transaction.js";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

export const emailJobPolicy = Object.freeze({
  maxAttempts: 5,
  leaseDurationMs: 120_000,
  initialRetryDelayMs: 15_000,
  recoveryLifetimeMs: 15 * 60_000,
  verificationLifetimeMs: 60 * 60_000,
  noticeLifetimeMs: 24 * 60 * 60_000,
});

type EnqueueInput =
  | {
      kind: "PASSWORD_RECOVERY";
      email: string;
    }
  | {
      kind: "EMAIL_VERIFICATION" | "PASSWORD_CHANGED";
      email: string;
      userId: string;
    };

type TerminalStatus =
  | "DELIVERED"
  | "DISCARDED"
  | "FAILED";

type ClaimedJobReference = {
  id: string;
  leaseToken: string;
  attempts: number;
  expiresAt: Date;
};

export async function enqueueAccountEmailJob(
  input: EnqueueInput,
  tx?: TransactionClient,
) {
  const email = input.email.trim().toLowerCase();

  if (!email || email.length > 254) {
    throw new RangeError("Invalid email job recipient.");
  }

  const now = new Date();

  const lifetime =
    input.kind === "PASSWORD_RECOVERY"
      ? emailJobPolicy.recoveryLifetimeMs
      : input.kind === "EMAIL_VERIFICATION"
        ? emailJobPolicy.verificationLifetimeMs
        : emailJobPolicy.noticeLifetimeMs;

  return (tx ?? prisma).accountEmailJob.create({
    data: {
      kind: input.kind,
      recipientEmail: email,

      userId:
        input.kind === "PASSWORD_RECOVERY"
          ? null
          : input.userId,

      availableAt: now,
      expiresAt: new Date(now.getTime() + lifetime),
    },
    select: {
      id: true,
    },
  });
}

export async function claimAccountEmailJob() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const now = new Date();

    const eligible: Prisma.AccountEmailJobWhereInput = {
      attempts: {
        lt: emailJobPolicy.maxAttempts,
      },
      expiresAt: {
        gt: now,
      },
      OR: [
        {
          status: "PENDING",
          availableAt: {
            lte: now,
          },
        },
        {
          status: "PROCESSING",
          leaseUntil: {
            lte: now,
          },
        },
      ],
    };

    const candidate = await prisma.accountEmailJob.findFirst({
      where: eligible,

      orderBy: [
        { availableAt: "asc" },
        { createdAt: "asc" },
        { id: "asc" },
      ],

      select: {
        id: true,
        expiresAt: true,
      },
    });

    if (!candidate) {
      return null;
    }

    const leaseToken = randomUUID();

    const leaseUntil = new Date(
      Math.min(
        now.getTime() + emailJobPolicy.leaseDurationMs,
        candidate.expiresAt.getTime(),
      ),
    );

    const acquired = await prisma.accountEmailJob.updateMany({
      where: {
        ...eligible,
        id: candidate.id,
      },
      data: {
        status: "PROCESSING",
        leaseToken,
        leaseUntil,
        attempts: {
          increment: 1,
        },
      },
    });

    if (acquired.count !== 1) {
      continue;
    }

    const job = await prisma.accountEmailJob.findFirst({
      where: {
        id: candidate.id,
        status: "PROCESSING",
        leaseToken,
        leaseUntil: {
          gt: new Date(),
        },
      },
    });

    if (job) {
      return {
        ...job,
        leaseToken,
      };
    }
  }

  return null;
}

function terminalData(
  status: TerminalStatus,
  now: Date,
) {
  return {
    status,
    completedAt: now,

    leaseToken: null,
    leaseUntil: null,

    userId: null,
    recipientEmail: null,
    accountTokenId: null,
    payloadCiphertext: null,
    payloadKeyVersion: null,
  };
}

export async function completeAccountEmailJob(
  id: string,
  leaseToken: string,
  status: TerminalStatus,
): Promise<boolean> {
  const now = new Date();

  const result = await prisma.accountEmailJob.updateMany({
    where: {
      id,
      status: "PROCESSING",
      leaseToken,
      leaseUntil: {
        gt: now,
      },
    },
    data: terminalData(status, now),
  });

  return result.count === 1;
}

export async function retryAccountEmailJob(
  job: ClaimedJobReference,
): Promise<boolean> {
  const now = new Date();

  const delay =
    emailJobPolicy.initialRetryDelayMs *
    2 ** Math.max(0, job.attempts - 1);

  const nextAttempt = new Date(now.getTime() + delay);

  if (
    job.attempts >= emailJobPolicy.maxAttempts ||
    nextAttempt >= job.expiresAt
  ) {
    return completeAccountEmailJob(
      job.id,
      job.leaseToken,
      "FAILED",
    );
  }

  const result = await prisma.accountEmailJob.updateMany({
    where: {
      id: job.id,
      status: "PROCESSING",
      leaseToken: job.leaseToken,
      leaseUntil: {
        gt: now,
      },
    },
    data: {
      status: "PENDING",
      availableAt: nextAttempt,
      leaseToken: null,
      leaseUntil: null,
    },
  });

  return result.count === 1;
}

export async function expireAccountEmailJobs(): Promise<number> {
  const now = new Date();

  const result = await prisma.accountEmailJob.updateMany({
    where: {
      AND: [
        {
          OR: [
            {
              status: "PENDING",
            },
            {
              status: "PROCESSING",
              leaseUntil: {
                lte: now,
              },
            },
          ],
        },
        {
          OR: [
            {
              expiresAt: {
                lte: now,
              },
            },
            {
              attempts: {
                gte: emailJobPolicy.maxAttempts,
              },
            },
          ],
        },
      ],
    },
    data: terminalData("FAILED", now),
  });

  return result.count;
}
