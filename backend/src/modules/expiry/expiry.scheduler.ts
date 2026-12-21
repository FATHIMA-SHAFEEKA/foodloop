import {
  expireListing,
  findOverdueListings,
} from "./expiry.service.js";

export type ExpiryBatchResult = {
  scanned: number;
  expired: number;
  expiredClaims: number;
  failed: number;
};

export type ExpirySchedulerOptions = {
  intervalMs?: number;
  batchSize?: number;
  processBatch?: typeof processExpiryBatch;
  onResult?: (result: ExpiryBatchResult) => void;
  onError?: (error: unknown) => void;
};

export async function processExpiryBatch(
  batchSize = 25,
  onError?: (error: unknown) => void,
): Promise<ExpiryBatchResult> {
  const listingIds = await findOverdueListings(
    batchSize,
  );

  const result: ExpiryBatchResult = {
    scanned: listingIds.length,
    expired: 0,
    expiredClaims: 0,
    failed: 0,
  };

  for (const listingId of listingIds) {
    try {
      const outcome = await expireListing(listingId);

      if (outcome.expired) {
        result.expired += 1;
        result.expiredClaims += outcome.expiredClaims;
      }
    } catch (error) {
      result.failed += 1;

      try {
        onError?.(error);
      } catch {
        // Reporting failures must not interrupt processing.
      }
    }
  }

  return result;
}

export function createExpiryScheduler(
  options: ExpirySchedulerOptions = {},
) {
  const intervalMs = options.intervalMs ?? 60000;
  const batchSize = options.batchSize ?? 25;

  if (
    !Number.isSafeInteger(intervalMs) ||
    intervalMs < 1000 ||
    intervalMs > 2147483647
  ) {
    throw new RangeError("Invalid expiry interval.");
  }

  if (
    !Number.isInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new RangeError("Invalid expiry batch size.");
  }

  let started = false;

  let timer: ReturnType<typeof setTimeout> | undefined;

  let inFlight: Promise<void> | undefined;

  function reportError(error: unknown) {
    try {
      options.onError?.(error);
    } catch {
      // Reporting failures must not stop the scheduler.
    }
  }

  function scheduleNext() {
    if (!started) {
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
        const result = await (options.processBatch ?? processExpiryBatch)(
          batchSize,
          reportError,
        );

        options.onResult?.(result);
      })
      .catch(reportError)
      .finally(() => {
        inFlight = undefined;
        scheduleNext();
      });

    return inFlight;
  }

  function start() {
    if (started || inFlight) {
      return;
    }

    started = true;

    void run();
  }

  async function stop() {
    started = false;

    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }

    await inFlight;
  }

  return {
    start,
    stop,
    isRunning: () => started,
    isProcessing: () => inFlight !== undefined,
  };
}
