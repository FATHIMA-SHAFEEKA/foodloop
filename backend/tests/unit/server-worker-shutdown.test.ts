import assert from "node:assert/strict";
import { test } from "node:test";

import express from "express";

import {
  startServer,
} from "../../src/lifecycle/server-lifecycle.js";

test("SEC-S001: shutdown waits for workers before disconnecting database", async () => {
  let disconnectCalls = 0;
  let workerStopped = false;

  let releaseWorker!: () => void;

  const worker = new Promise<void>((resolve) => {
    releaseWorker = resolve;
  });

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 2000,

    connect: async () => {},

    disconnect: async () => {
      assert.equal(workerStopped, true);
      disconnectCalls += 1;
    },
  });

  try {
    const shutdown = lifecycle.shutdown(async () => {
      await worker;
      workerStopped = true;
    });

    assert.equal(lifecycle.server.listening, false);
    assert.equal(disconnectCalls, 0);

    assert.strictEqual(
      lifecycle.shutdown(),
      shutdown,
    );

    releaseWorker();

    await shutdown;

    assert.equal(workerStopped, true);
    assert.equal(disconnectCalls, 1);
  } finally {
    releaseWorker();
    await lifecycle.shutdown();
  }
});

test("SEC-S002: shutdown deadline includes stalled workers", async () => {
  let disconnectCalls = 0;

  let releaseWorker!: () => void;
  let finishDisconnect!: () => void;

  const worker = new Promise<void>((resolve) => {
    releaseWorker = resolve;
  });

  const disconnected = new Promise<void>((resolve) => {
    finishDisconnect = resolve;
  });

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 50,

    connect: async () => {},

    disconnect: async () => {
      disconnectCalls += 1;
      finishDisconnect();
    },
  });

  try {
    await assert.rejects(
      lifecycle.shutdown(() => worker),
      /Server shutdown timed out/,
    );

    assert.equal(lifecycle.server.listening, false);
    assert.equal(disconnectCalls, 0);
  } finally {
    releaseWorker();
    await disconnected;
  }

  assert.equal(disconnectCalls, 1);
});

test("SEC-S003: worker shutdown failure still releases database resources", async () => {
  let disconnectCalls = 0;

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 2000,

    connect: async () => {},

    disconnect: async () => {
      disconnectCalls += 1;
    },
  });

  await assert.rejects(
    lifecycle.shutdown(async () => {
      throw new Error("Simulated worker failure.");
    }),
    /Simulated worker failure/,
  );

  assert.equal(lifecycle.server.listening, false);
  assert.equal(disconnectCalls, 1);
});
