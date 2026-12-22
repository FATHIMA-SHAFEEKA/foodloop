
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  parseEnvironment,
} from "../../src/config/env.js";

test("BE-U001: applies default environment values", () => {
  const config = parseEnvironment({});

  assert.equal(config.nodeEnv, "development");
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.port, 5000);
  assert.equal(config.logLevel, "info");
  assert.equal(config.shutdownTimeoutMs, 10000);
  assert.equal(config.isProduction, false);
  assert.equal(config.isTest, false);
});

test("BE-U002: parses valid custom configuration", () => {
  const config = parseEnvironment({
    NODE_ENV: "production",
    APP_PUBLIC_ORIGIN: "https://foodloop.example.test",
    SMTP_HOST: "smtp.example.test",
    SMTP_PORT: "587",
    SMTP_USER: "test-user",
    SMTP_PASSWORD: "test-fixture-only",
    EMAIL_FROM: "foodloop@example.test",
    PICKUP_ENCRYPTION_KEY: "ab".repeat(32),
    PICKUP_DIGEST_KEY: "cd".repeat(32),
    HOST: "0.0.0.0",
    PORT: "8080",
    LOG_LEVEL: "warn",
    SHUTDOWN_TIMEOUT_MS: "15000",
  });

  assert.equal(config.port, 8080);
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.logLevel, "warn");
  assert.equal(config.shutdownTimeoutMs, 15000);
  assert.equal(config.isProduction, true);
});

test("BE-U003: identifies the test environment", () => {
  const config = parseEnvironment({
    NODE_ENV: "test",
  });

  assert.equal(config.isTest, true);
  assert.equal(config.isProduction, false);
});

test("BE-U004: rejects an invalid environment", () => {
  assert.throws(
    () => parseEnvironment({
      NODE_ENV: "invalid",
    }),
    /NODE_ENV/,
  );
});

test("BE-U005: rejects invalid ports", () => {
  for (const port of ["0", "-1", "65536", "abc", "1.5"]) {
    assert.throws(
      () => parseEnvironment({ PORT: port }),
      /PORT/,
    );
  }
});

test("BE-U006: rejects an empty host", () => {
  assert.throws(
    () => parseEnvironment({ HOST: " " }),
    /HOST/,
  );
});

test("BE-U007: rejects an invalid logging level", () => {
  assert.throws(
    () => parseEnvironment({
      LOG_LEVEL: "invalid",
    }),
    /LOG_LEVEL/,
  );
});

test("BE-U008: rejects invalid shutdown timeouts", () => {
  for (const timeout of ["0", "999", "60001", "abc"]) {
    assert.throws(
      () => parseEnvironment({
        SHUTDOWN_TIMEOUT_MS: timeout,
      }),
      /SHUTDOWN_TIMEOUT_MS/,
    );
  }
});

test("BE-U009: configuration is immutable", () => {
  assert.equal(
    Object.isFrozen(parseEnvironment({})),
    true,
  );
});

test("BE-U010: configuration errors omit submitted values", () => {
  assert.throws(
    () => parseEnvironment({
      PORT: "private-test-value",
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /PORT/);
      assert.doesNotMatch(
        error.message,
        /private-test-value/,
      );

      return true;
    },
  );
});
