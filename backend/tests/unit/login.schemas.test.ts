import assert from "node:assert/strict";
import { test } from "node:test";

import {
  loginSchema,
} from "../../src/modules/auth/auth.schemas.js";

const validInput = {
  email: "receiver@example.test",
  password: "FoodLoop-Test-Password-2026",
};

test("AUTH-U021: accepts valid login credentials", () => {
  const result = loginSchema.safeParse(validInput);

  assert.equal(result.success, true);
});

test("AUTH-U022: normalizes login email", () => {
  const result = loginSchema.parse({
    ...validInput,
    email: "  RECEIVER@EXAMPLE.TEST  ",
  });

  assert.equal(
    result.email,
    "receiver@example.test",
  );
});

test("AUTH-U023: rejects invalid login email", () => {
  const result = loginSchema.safeParse({
    ...validInput,
    email: "invalid-email",
  });

  assert.equal(result.success, false);
});

test("AUTH-U024: rejects an empty login password", () => {
  const result = loginSchema.safeParse({
    ...validInput,
    password: "",
  });

  assert.equal(result.success, false);
});

test("AUTH-U025: rejects oversized login passwords", () => {
  const result = loginSchema.safeParse({
    ...validInput,
    password: "a".repeat(129),
  });

  assert.equal(result.success, false);
});

test("AUTH-U026: preserves password whitespace", () => {
  const password = "  Test-Password  ";

  const result = loginSchema.parse({
    ...validInput,
    password,
  });

  assert.equal(result.password, password);
});

test("AUTH-U027: permits existing short credentials for verification", () => {
  const result = loginSchema.safeParse({
    ...validInput,
    password: "short",
  });

  assert.equal(result.success, true);
});

test("AUTH-U028: rejects unexpected login properties", () => {
  const result = loginSchema.safeParse({
    ...validInput,
    role: "ADMIN",
    accountStatus: "ACTIVE",
  });

  assert.equal(result.success, false);
});