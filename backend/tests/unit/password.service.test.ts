import assert from "node:assert/strict";
import { test } from "node:test";

import {
  hashPassword,
  verifyPassword,
} from "../../src/modules/auth/password.service.js";

const testPassword =
  "FoodLoop-Test-Password-2026";

test("AUTH-U001: generates an Argon2id password hash", async () => {
  const hash = await hashPassword(testPassword);

  assert.ok(hash.startsWith("$argon2id$"));
});

test("AUTH-U002: password hash differs from plaintext", async () => {
  const hash = await hashPassword(testPassword);

  assert.notEqual(hash, testPassword);
  assert.ok(!hash.includes(testPassword));
});

test("AUTH-U003: verifies the correct password", async () => {
  const hash = await hashPassword(testPassword);

  const result = await verifyPassword(
    testPassword,
    hash,
  );

  assert.equal(result, true);
});

test("AUTH-U004: rejects an incorrect password", async () => {
  const hash = await hashPassword(testPassword);

  const result = await verifyPassword(
    "Incorrect-Test-Password",
    hash,
  );

  assert.equal(result, false);
});

test("AUTH-U005: generates different hashes for the same password", async () => {
  const firstHash = await hashPassword(testPassword);
  const secondHash = await hashPassword(testPassword);

  assert.notEqual(firstHash, secondHash);

  assert.equal(
    await verifyPassword(testPassword, firstHash),
    true,
  );

  assert.equal(
    await verifyPassword(testPassword, secondHash),
    true,
  );
});

test("AUTH-U006: rejects a malformed Argon2id hash", async () => {
  const result = await verifyPassword(
    testPassword,
    "$argon2id$invalid-hash",
  );

  assert.equal(result, false);
});

test("AUTH-U007: rejects an unsupported hash format", async () => {
  const result = await verifyPassword(
    testPassword,
    "unsupported-hash-format",
  );

  assert.equal(result, false);
});

test("AUTH-U008: preserves password whitespace during hashing", async () => {
  const password = ` ${testPassword} `;

  const hash = await hashPassword(password);

  assert.equal(
    await verifyPassword(password, hash),
    true,
  );

  assert.equal(
    await verifyPassword(testPassword, hash),
    false,
  );
});