import assert from "node:assert/strict";
import { test } from "node:test";

import {
  registerSchema,
} from "../../src/modules/auth/auth.schemas.js";

const validInput = {
  email: "receiver@example.test",
  password: "FoodLoop-Test-Password-2026",
  displayName: "Test Receiver",
  role: "RECEIVER",
};

test("AUTH-U009: accepts valid receiver registration", () => {
  const result = registerSchema.safeParse(validInput);

  assert.equal(result.success, true);

  if (result.success) {
    assert.equal(result.data.role, "RECEIVER");
  }
});

test("AUTH-U010: accepts valid donor registration", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    role: "DONOR",
    organizationName: "Test Bakery",
    organizationType: "Bakery",
  });

  assert.equal(result.success, true);

  if (result.success) {
    assert.equal(result.data.role, "DONOR");
  }
});

test("AUTH-U011: normalizes email addresses", () => {
  const result = registerSchema.parse({
    ...validInput,
    email: "  RECEIVER@EXAMPLE.TEST  ",
  });

  assert.equal(
    result.email,
    "receiver@example.test",
  );
});

test("AUTH-U012: rejects invalid email addresses", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    email: "invalid-email",
  });

  assert.equal(result.success, false);
});

test("AUTH-U013: rejects passwords below the minimum length", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    password: "a".repeat(14),
  });

  assert.equal(result.success, false);
});

test("AUTH-U014: rejects passwords above the maximum length", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    password: "a".repeat(129),
  });

  assert.equal(result.success, false);
});

test("AUTH-U015: accepts password length boundaries", () => {
  for (const length of [15, 128]) {
    const result = registerSchema.safeParse({
      ...validInput,
      password: "a".repeat(length),
    });

    assert.equal(result.success, true);
  }
});

test("AUTH-U016: rejects unsupported account roles", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    role: "ADMIN",
  });

  assert.equal(result.success, false);
});

test("AUTH-U017: rejects empty display names", () => {
  const result = registerSchema.safeParse({
    ...validInput,
    displayName: "   ",
  });

  assert.equal(result.success, false);
});

test("AUTH-U018: rejects protected account properties", () => {
  const protectedFields = {
    id: "untrusted-id",
    accountStatus: "ACTIVE",
    passwordHash: "untrusted-hash",
    emailVerifiedAt: "2026-12-13",
  };

  for (const [field, value] of Object.entries(
    protectedFields,
  )) {
    const result = registerSchema.safeParse({
      ...validInput,
      [field]: value,
    });

    assert.equal(
      result.success,
      false,
      `Protected field must be rejected: ${field}`,
    );
  }
});

test("AUTH-U019: permits omitted optional profile fields", () => {
  const result = registerSchema.parse(validInput);

  assert.equal(result.phone, undefined);
  assert.equal(result.organizationName, undefined);
  assert.equal(result.organizationType, undefined);
});

test("AUTH-U020: trims profile fields without modifying passwords", () => {
  const password = "  FoodLoop-Test-Password-2026  ";

  const result = registerSchema.parse({
    ...validInput,
    password,
    displayName: "  Test Receiver  ",
    phone: "  0700000000  ",
    organizationName: "  Test Organization  ",
    organizationType: "  Charity  ",
  });

  assert.equal(result.password, password);
  assert.equal(result.displayName, "Test Receiver");
  assert.equal(result.phone, "0700000000");

  assert.equal(
    result.organizationName,
    "Test Organization",
  );

  assert.equal(
    result.organizationType,
    "Charity",
  );
});