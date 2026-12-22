import { prisma } from "../../database/prisma.js";

import type {
  EmailTransport,
} from "./email.service.js";

import type {
  EmailPayloadCipher,
} from "./email-payload.crypto.js";

import {
  claimAccountEmailJob,
  completeAccountEmailJob,
  retryAccountEmailJob,
  expireAccountEmailJobs,
} from "./email-job.repository.js";

import {
  prepareAccountEmailJob,
} from "./email-job-preparation.service.js";

const retentionMs = 7 * 24 * 60 * 60_000;

export type EmailBatchResult = {
  scanned: number;
  delivered: number;
  discarded: number;
  failed: number;
  leaseLost: number;
  expired: number;
  purged: number;
};

type EmailBatchOptions = {
  cipher: EmailPayloadCipher;
  transport: EmailTransport;
  publicOrigin: string;
  batchSize?: number;
  shouldContinue?: () => boolean;
  onError?: () => void;
};

type EmailWorkerOptions = EmailBatchOptions & {
  intervalMs?: number;
  onResult?: (result: EmailBatchResult) => void;
};

function validateBatchSize(batchSize: number): void {
  if (
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new RangeError("Invalid email worker batch size.");
  }
}

function safelyReportError(
  onError?: () => void,
): void {
  try {
    onError?.();
  } catch {
    // Reporting must not interrupt queue processing.
  }
}

export async function purgeCompletedEmailJobs(): Promise<number> {
  const cutoff = new Date(Date.now() - retentionMs);

  const candidates = await prisma.accountEmailJob.findMany({
    where: {
      status: {
        in: ["DELIVERED", "DISCARDED", "FAILED"],
      },
      completedAt: {
        lte: cutoff,
      },
    },
    orderBy: {
      completedAt: "asc",
    },
    take: 100,
    select: {
      id: true,
    },
  });

  if (candidates.length === 0) {
    return 0;
  }

  const removed = await prisma.accountEmailJob.deleteMany({
    where: {
      id: {
        in: candidates.map((candidate) => candidate.id),
      },
      status: {
        in: ["DELIVERED", "DISCARDED", "FAILED"],
      },
      completedAt: {
        lte: cutoff,
      },
    },
  });

  return removed.count;
}

export async function processAccountEmailBatch(
  options: EmailBatchOptions,
): Promise<EmailBatchResult> {
  const batchSize = options.batchSize ?? 10;

  validateBatchSize(batchSize);

  const result: EmailBatchResult = {
    scanned: 0,
    delivered: 0,
    discarded: 0,
    failed: 0,
    leaseLost: 0,
    expired: 0,
    purged: 0,
  };

  if (options.shouldContinue?.() === false) {
    return result;
  }

  result.expired = await expireAccountEmailJobs();
  result.purged = await purgeCompletedEmailJobs();

  for (let index = 0; index < batchSize; index += 1) {
    if (options.shouldContinue?.() === false) {
      break;
    }

    const job = await claimAccountEmailJob();

    if (!job) {
      break;
    }

    result.scanned += 1;

    try {
      const prepared = await prepareAccountEmailJob(
        job,
        options.cipher,
        options.publicOrigin,
      );

      if (prepared.status !== "READY") {
        if (prepared.status === "DISCARD") {
          const completed =
            await completeAccountEmailJob(
              job.id,
              job.leaseToken,
              "DISCARDED",
            );

          if (completed) {
            result.discarded += 1;
          } else {
            result.leaseLost += 1;
          }
        } else {
          result.leaseLost += 1;
        }

        continue;
      }

      // Confirm that this worker still holds the lease.
      const now = new Date();

      const current = await prisma.accountEmailJob.findFirst({
        where: {
          id: job.id,
          status: "PROCESSING",
          leaseToken: job.leaseToken,
          leaseUntil: { gt: now },
          expiresAt: { gt: now },
        },
        select: {
          id: true,
        },
      });

      if (!current) {
        result.leaseLost += 1;
        continue;
      }

      await options.transport.send(prepared.message);

      const completed = await completeAccountEmailJob(
        job.id,
        job.leaseToken,
        "DELIVERED",
      );

      if (completed) {
        result.delivered += 1;
      } else {
        result.leaseLost += 1;
      }
    } catch {
      // Never report message contents, raw tokens,
      // encryption keys or SMTP credentials.
      result.failed += 1;

      safelyReportError(options.onError);

      try {
        const released = await retryAccountEmailJob(job);

        if (!released) {
          result.leaseLost += 1;
        }
      } catch {
        // An abandoned job can be recovered when
        // its processing lease expires.
        safelyReportError(options.onError);
      }
    }
  }

  return result;
}

export function createAccountEmailWorker(
  options: EmailWorkerOptions,
) {
  const intervalMs = options.intervalMs ?? 5000;
  const batchSize = options.batchSize ?? 10;

  validateBatchSize(batchSize);

  if (
    !Number.isSafeInteger(intervalMs) ||
    intervalMs < 1000 ||
    intervalMs > 2147483647
  ) {
    throw new RangeError(
      "Invalid email worker interval.",
    );
  }

  let running = false;

  let timer: ReturnType<typeof setTimeout> | undefined;

  let inFlight: Promise<void> | undefined;

  function scheduleNext(): void {
    if (!running) {
      return;
    }

    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, intervalMs);

    timer.unref();
  }

  function run(): Promise<void> {
    if (inFlight) {
      return inFlight;
    }

    inFlight = Promise.resolve()
      .then(async () => {
        const result = await processAccountEmailBatch({
          ...options,
          batchSize,
          shouldContinue: () => running,
        });

        options.onResult?.(result);
      })
      .catch(() => {
        safelyReportError(options.onError);
      })
      .finally(() => {
        inFlight = undefined;
        scheduleNext();
      });

    return inFlight;
  }

  function start(): void {
    if (running || inFlight) {
      return;
    }

    running = true;
    void run();
  }

  async function stop(): Promise<void> {
    running = false;

    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }

    await inFlight;
  }

  return {
    start,
    stop,
    isRunning: () => running,
    isProcessing: () => inFlight !== undefined,
  };
}
