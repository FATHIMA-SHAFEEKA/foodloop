
import assert from "node:assert/strict";
import { test } from "node:test";

import express from "express";

import {
  startServer,
} from "../../src/lifecycle/server-lifecycle.js";

test("BE-U015: connects before accepting HTTP requests", async () => {
  const events: string[] = [];

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 1000,

    connect: async () => {
      events.push("connected");
    },

    disconnect: async () => {
      events.push("disconnected");
    },
  });

  try {
    events.push("listening");

    assert.equal(lifecycle.server.listening, true);

    assert.deepEqual(events, [
      "connected",
      "listening",
    ]);
  } finally {
    await lifecycle.shutdown();
  }
});

test("BE-U016: shutdown closes HTTP and database resources", async () => {
  let disconnected = false;

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 1000,
    connect: async () => {},

    disconnect: async () => {
      disconnected = true;
    },
  });

  await lifecycle.shutdown();

  assert.equal(lifecycle.server.listening, false);
  assert.equal(disconnected, true);
});

test("BE-U017: repeated shutdown calls reuse one promise", async () => {
  let disconnectCount = 0;

  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 1000,
    connect: async () => {},

    disconnect: async () => {
      disconnectCount++;
    },
  });

  const first = lifecycle.shutdown();
  const second = lifecycle.shutdown();

  assert.equal(first, second);

  await Promise.all([first, second]);

  assert.equal(disconnectCount, 1);
});

test("BE-U018: connection failure prevents startup", async () => {
  let disconnected = false;

  await assert.rejects(
    startServer({
      app: express(),
      host: "127.0.0.1",
      port: 0,
      shutdownTimeoutMs: 1000,

      connect: async () => {
        throw new Error("Test connection failure");
      },

      disconnect: async () => {
        disconnected = true;
      },
    }),
    /Test connection failure/,
  );

  assert.equal(disconnected, true);
});

test("BE-U019: startup failure preserves original error", async () => {
  await assert.rejects(
    startServer({
      app: express(),
      host: "127.0.0.1",
      port: 0,
      shutdownTimeoutMs: 1000,

      connect: async () => {
        throw new Error("Original startup error");
      },

      disconnect: async () => {
        throw new Error("Cleanup error");
      },
    }),
    /Original startup error/,
  );
});

test("BE-U020: shutdown reports database cleanup failure", async () => {
  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 1000,
    connect: async () => {},

    disconnect: async () => {
      throw new Error("Test disconnect failure");
    },
  });

  await assert.rejects(
    lifecycle.shutdown(),
    /Test disconnect failure/,
  );

  assert.equal(lifecycle.server.listening, false);
});

test("BE-U021: shutdown enforces its deadline", async () => {
  const lifecycle = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 50,
    connect: async () => {},

    disconnect: () =>
      new Promise<void>(() => {}),
  });

  await assert.rejects(
    lifecycle.shutdown(),
    /Server shutdown timed out/,
  );

  assert.equal(lifecycle.server.listening, false);
});

test("BE-U022: occupied HTTP port triggers startup cleanup", async () => {
  const first = await startServer({
    app: express(),
    host: "127.0.0.1",
    port: 0,
    shutdownTimeoutMs: 1000,
    connect: async () => {},
    disconnect: async () => {},
  });

  let disconnected = false;

  try {
    const address = first.server.address();

    assert.ok(
      address && typeof address === "object",
    );

    await assert.rejects(
      startServer({
        app: express(),
        host: "127.0.0.1",
        port: address.port,
        shutdownTimeoutMs: 1000,
        connect: async () => {},

        disconnect: async () => {
          disconnected = true;
        },
      }),
      { code: "EADDRINUSE" },
    );

    assert.equal(disconnected, true);
  } finally {
    await first.shutdown();
  }
});
