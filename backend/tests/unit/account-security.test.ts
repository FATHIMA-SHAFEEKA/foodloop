import assert from "node:assert/strict";
import { test } from "node:test";

import {
  generateAccountToken,
  hashAccountToken,
  isAccountToken,
  isAccountTokenUsable,
  accountTokenConfig,
} from "../../src/modules/auth/account-token.service.js";

import {
  parseEmailConfiguration,
} from "../../src/config/email.js";

import {
  buildVerificationEmail,
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
} from "../../src/modules/email/email.templates.js";

const productionFixture = {
  NODE_ENV: "production",
  APP_PUBLIC_ORIGIN: "https://foodloop.example.test",
  SMTP_HOST: "smtp.example.test",
  SMTP_PORT: "587",
  SMTP_USER: "test-user",
  SMTP_PASSWORD: "test-fixture-only",
  EMAIL_FROM: "foodloop@example.test",
};

const now = new Date("2026-01-01T12:00:00.000Z");

function validRecord() {
  return {
    expiresAt: new Date(now.getTime() + 60_000),
    consumedAt: null as Date | null,
    invalidatedAt: null as Date | null,
  };
}

test("SEC-U001: generates a valid account token", () => {
  const { token } = generateAccountToken();

  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(isAccountToken(token), true);
});

test("SEC-U002: generates a SHA-256 token digest", () => {
  const { token, tokenHash } = generateAccountToken();

  assert.match(tokenHash, /^[a-f0-9]{64}$/);
  assert.notEqual(tokenHash, token);
});

test("SEC-U003: token hashing is deterministic", () => {
  const { token, tokenHash } = generateAccountToken();

  assert.equal(hashAccountToken(token), tokenHash);
});

test("SEC-U004: generated tokens are unique", () => {
  const tokens = Array.from(
    { length: 100 },
    () => generateAccountToken().token,
  );

  assert.equal(new Set(tokens).size, tokens.length);
});

test("SEC-U005: malformed tokens are rejected", () => {
  for (const value of [
    "",
    "short",
    "a".repeat(42),
    "a".repeat(44),
    "!".repeat(43),
    null,
    undefined,
    123,
  ]) {
    assert.equal(isAccountToken(value), false);
  }
});

test("SEC-U006: malformed tokens cannot be hashed", () => {
  assert.throws(() => hashAccountToken("invalid"));
});

test("SEC-U007: valid unused token remains usable", () => {
  assert.equal(
    isAccountTokenUsable(validRecord(), now),
    true,
  );
});

test("SEC-U008: expired token is rejected", () => {
  assert.equal(
    isAccountTokenUsable({
      ...validRecord(),
      expiresAt: new Date(now.getTime() - 1),
    }, now),
    false,
  );
});

test("SEC-U009: exact expiry boundary is rejected", () => {
  assert.equal(
    isAccountTokenUsable({
      ...validRecord(),
      expiresAt: now,
    }, now),
    false,
  );
});

test("SEC-U010: consumed token is rejected", () => {
  assert.equal(
    isAccountTokenUsable({
      ...validRecord(),
      consumedAt: now,
    }, now),
    false,
  );
});

test("SEC-U011: invalidated token is rejected", () => {
  assert.equal(
    isAccountTokenUsable({
      ...validRecord(),
      invalidatedAt: now,
    }, now),
    false,
  );
});

test("SEC-U012: token lifetimes match security policy", () => {
  assert.equal(
    accountTokenConfig.passwordResetLifetimeMs,
    30 * 60 * 1000,
  );

  assert.equal(
    accountTokenConfig.emailVerificationLifetimeMs,
    24 * 60 * 60 * 1000,
  );
});

test("SEC-U013: development uses preview transport", () => {
  const config = parseEmailConfiguration(
    { NODE_ENV: "development" },
    false,
  );

  assert.equal(config.mode, "preview");
  assert.equal(config.publicOrigin, "http://localhost:5173");
});

test("SEC-U014: tests use memory transport", () => {
  const config = parseEmailConfiguration(
    { NODE_ENV: "test" },
    false,
  );

  assert.equal(config.mode, "memory");
});

test("SEC-U015: production uses SMTP transport", () => {
  const config = parseEmailConfiguration(
    productionFixture,
    true,
  );

  assert.equal(config.mode, "smtp");
  assert.equal(config.smtp?.port, 587);
  assert.equal(config.smtp?.secure, false);
});

test("SEC-U016: port 465 enables implicit TLS", () => {
  const config = parseEmailConfiguration({
    ...productionFixture,
    SMTP_PORT: "465",
  }, true);

  assert.equal(config.smtp?.secure, true);
});

test("SEC-U017: production rejects HTTP origin", () => {
  assert.throws(() => parseEmailConfiguration({
    ...productionFixture,
    APP_PUBLIC_ORIGIN: "http://foodloop.example.test",
  }, true));
});

test("SEC-U018: origin rejects paths and credentials", () => {
  for (const origin of [
    "https://foodloop.example.test/path",
    "https://user:password@foodloop.example.test",
    "https://foodloop.example.test?query=1",
    "https://foodloop.example.test#fragment",
    "javascript:alert(1)",
  ]) {
    assert.throws(() => parseEmailConfiguration({
      ...productionFixture,
      APP_PUBLIC_ORIGIN: origin,
    }, true));
  }
});

test("SEC-U019: production requires SMTP configuration", () => {
  assert.throws(() => parseEmailConfiguration({
    NODE_ENV: "production",
    APP_PUBLIC_ORIGIN: "https://foodloop.example.test",
  }, true));
});

test("SEC-U020: invalid SMTP ports are rejected", () => {
  for (const port of ["0", "65536", "invalid", "12.5"]) {
    assert.throws(() => parseEmailConfiguration({
      ...productionFixture,
      SMTP_PORT: port,
    }, true));
  }
});

test("SEC-U021: configuration errors omit secrets", () => {
  const secret = "synthetic-test-secret";

  assert.throws(
    () => parseEmailConfiguration({
      ...productionFixture,
      SMTP_PASSWORD: secret,
      SMTP_PORT: "invalid",
    }, true),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message.includes(secret), false);
      return true;
    },
  );
});

test("SEC-U022: verification link uses URL fragment", () => {
  const { token } = generateAccountToken();

  const message = buildVerificationEmail(
    "receiver@example.test",
    token,
    productionFixture.APP_PUBLIC_ORIGIN,
  );

  const link = new URL(
    `/verify-email#token=${token}`,
    productionFixture.APP_PUBLIC_ORIGIN,
  );

  assert.equal(message.to, "receiver@example.test");
  assert.ok(message.text.includes(link.href));
  assert.equal(message.text.includes(`?token=${token}`), false);
});

test("SEC-U023: reset link uses URL fragment", () => {
  const { token } = generateAccountToken();

  const message = buildPasswordResetEmail(
    "receiver@example.test",
    token,
    productionFixture.APP_PUBLIC_ORIGIN,
  );

  const link = new URL(
    `/reset-password#token=${token}`,
    productionFixture.APP_PUBLIC_ORIGIN,
  );

  assert.ok(message.text.includes(link.href));
  assert.equal(message.text.includes(`?token=${token}`), false);
});

test("SEC-U024: password change notice contains no reset link", () => {
  const message = buildPasswordChangedEmail(
    "receiver@example.test",
  );

  assert.equal(message.to, "receiver@example.test");
  assert.ok(message.subject.length > 0);
  assert.ok(message.text.length > 0);
  assert.equal(message.text.includes("token="), false);
});