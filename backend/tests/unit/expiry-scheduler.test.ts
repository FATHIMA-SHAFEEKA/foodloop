import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createExpiryScheduler,
  type ExpiryBatchResult,
} from "../../src/modules/expiry/expiry.scheduler.js";

const emptyResult: ExpiryBatchResult = {
  scanned: 0,
  expired: 0,
  expiredClaims: 0,
  failed: 0,
};

function deferred() {
  let resolve!: () => void;

  const promise = new Promise<void>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

test("M4-U001: scheduler initially stopped", () => {
  const scheduler = createExpiryScheduler();

  assert.equal(scheduler.isRunning(), false);
  assert.equal(scheduler.isProcessing(), false);
});

test("M4-U002: invalid interval rejected", () => {
  for (const intervalMs of [
    0,
    -1,
    999,
    NaN,
    Infinity,
    1000.5,
    2147483648,
  ]) {
    assert.throws(
      () => createExpiryScheduler({ intervalMs }),
      RangeError,
    );
  }
});

test("M4-U003: invalid batch size rejected", () => {
  for (const batchSize of [
    0,
    -1,
    101,
    NaN,
    1.5,
  ]) {
    assert.throws(
      () => createExpiryScheduler({ batchSize }),
      RangeError,
    );
  }
});

test("M4-U004: startup executes immediate batch", async () => {
  let calls = 0;

  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      calls += 1;
      return emptyResult;
    },
  });

  scheduler.start();

  assert.equal(scheduler.isRunning(), true);

  await scheduler.stop();

  assert.equal(calls, 1);
  assert.equal(scheduler.isRunning(), false);
});

test("M4-U005: duplicate start does not overlap", async () => {
  let calls = 0;

  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      calls += 1;
      return emptyResult;
    },
  });

  scheduler.start();
  scheduler.start();
  scheduler.start();

  await scheduler.stop();

  assert.equal(calls, 1);
});

test("M4-U006: configured batch size forwarded", async () => {
  let received: number | undefined;

  const scheduler = createExpiryScheduler({
    batchSize: 50,

    processBatch: async (size) => {
      received = size;
      return emptyResult;
    },
  });

  scheduler.start();
  await scheduler.stop();

  assert.equal(received, 50);
});

test("M4-U007: successful result reported", async () => {
  const expected = {
    scanned: 5,
    expired: 4,
    expiredClaims: 7,
    failed: 1,
  };

  let received: ExpiryBatchResult | undefined;

  const scheduler = createExpiryScheduler({
    processBatch: async () => expected,

    onResult: (result) => {
      received = result;
    },
  });

  scheduler.start();
  await scheduler.stop();

  assert.deepEqual(received, expected);
});

test("M4-U008: processing error reported safely", async () => {
  const expected = new Error("Synthetic failure");

  let received: unknown;

  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      throw expected;
    },

    onError: (error) => {
      received = error;
    },
  });

  scheduler.start();
  await scheduler.stop();

  assert.equal(received, expected);
  assert.equal(scheduler.isProcessing(), false);
});

test("M4-U009: shutdown waits for active batch", async () => {
  const gate = deferred();

  let stopped = false;

  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      await gate.promise;
      return emptyResult;
    },
  });

  scheduler.start();

  const shutdown = scheduler.stop().then(() => {
    stopped = true;
  });

  await Promise.resolve();

  assert.equal(stopped, false);
  assert.equal(scheduler.isProcessing(), true);

  gate.resolve();

  await shutdown;

  assert.equal(stopped, true);
  assert.equal(scheduler.isProcessing(), false);
});

test("M4-U010: scheduler can restart after shutdown", async () => {
  let calls = 0;

  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      calls += 1;
      return emptyResult;
    },
  });

  scheduler.start();
  await scheduler.stop();

  scheduler.start();
  await scheduler.stop();

  assert.equal(calls, 2);
});

test("M4-U011: reporting failure does not break shutdown", async () => {
  const scheduler = createExpiryScheduler({
    processBatch: async () => {
      throw new Error("Synthetic processing failure");
    },

    onError: () => {
      throw new Error("Synthetic reporting failure");
    },
  });

  scheduler.start();

  await scheduler.stop();

  assert.equal(scheduler.isProcessing(), false);
});

test("M4-U012: repeated shutdown is safe", async () => {
  const scheduler = createExpiryScheduler({
    processBatch: async () => emptyResult,
  });

  scheduler.start();

  await Promise.all([
    scheduler.stop(),
    scheduler.stop(),
    scheduler.stop(),
  ]);

  assert.equal(scheduler.isRunning(), false);
  assert.equal(scheduler.isProcessing(), false);
});
