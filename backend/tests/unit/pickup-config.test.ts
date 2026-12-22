import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";

import {
  validatePickupConfiguration,
} from "../../src/config/pickup.js";

import {
  parseEnvironment,
} from "../../src/config/env.js";

function validKeys(): NodeJS.ProcessEnv {
  return {
    PICKUP_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    PICKUP_DIGEST_KEY: randomBytes(32).toString("hex"),
  };
}

test("M3-U029: valid independent pickup keys are accepted", () => {
  assert.doesNotThrow(() =>
    validatePickupConfiguration(validKeys()),
  );
});

test("M3-U030: missing encryption key is rejected", () => {
  const input = validKeys();
  delete input.PICKUP_ENCRYPTION_KEY;

  assert.throws(
    () => validatePickupConfiguration(input),
    /PICKUP_ENCRYPTION_KEY/,
  );
});

test("M3-U031: missing digest key is rejected", () => {
  const input = validKeys();
  delete input.PICKUP_DIGEST_KEY;

  assert.throws(
    () => validatePickupConfiguration(input),
    /PICKUP_DIGEST_KEY/,
  );
});

test("M3-U032: malformed pickup keys are rejected", () => {
  for (const invalid of ["", "abc", "z".repeat(64), "a".repeat(63)]) {
    assert.throws(() =>
      validatePickupConfiguration({
        ...validKeys(),
        PICKUP_ENCRYPTION_KEY: invalid,
      }),
    );
  }
});

test("M3-U033: identical pickup keys are rejected", () => {
  const key = randomBytes(32).toString("hex");

  assert.throws(
    () =>
      validatePickupConfiguration({
        PICKUP_ENCRYPTION_KEY: key,
        PICKUP_DIGEST_KEY: key,
      }),
    /must be different/,
  );
});

test("M3-U034: key separation is case insensitive", () => {
  const key = "ab".repeat(32);

  assert.throws(
    () =>
      validatePickupConfiguration({
        PICKUP_ENCRYPTION_KEY: key,
        PICKUP_DIGEST_KEY: key.toUpperCase(),
      }),
    /must be different/,
  );
});

test("M3-U035: configuration errors never expose key values", () => {
  const invalidValue = "private-invalid-test-value";

  assert.throws(
    () =>
      validatePickupConfiguration({
        ...validKeys(),
        PICKUP_ENCRYPTION_KEY: invalidValue,
      }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(!error.message.includes(invalidValue));
      return true;
    },
  );
});

test("M3-U036: production environment requires pickup keys", () => {
  assert.throws(
    () => parseEnvironment({
      NODE_ENV: "production",
    }),
    /Invalid pickup configuration/,
  );
});

test("M3-U037: production accepts valid pickup configuration", () => {
  const config = parseEnvironment({
    NODE_ENV: "production",
    APP_PUBLIC_ORIGIN: "https://foodloop.example.test",
    SMTP_HOST: "smtp.example.test",
    SMTP_PORT: "587",
    SMTP_USER: "test-user",
    SMTP_PASSWORD: "test-fixture-only",
    EMAIL_FROM: "foodloop@example.test",
    ...validKeys(),
  });

  assert.equal(config.isProduction, true);

  assert.equal(
    Object.hasOwn(config, "PICKUP_ENCRYPTION_KEY"),
    false,
  );

  assert.equal(
    Object.hasOwn(config, "PICKUP_DIGEST_KEY"),
    false,
  );
});

test("M3-U038: existing isolated test configuration remains compatible", () => {
  const config = parseEnvironment({
    NODE_ENV: "test",
  });

  assert.equal(config.isTest, true);
});
