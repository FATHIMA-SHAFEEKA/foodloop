import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  verifyPickupSchema,
  confirmCollectionSchema,
} from "../../src/modules/pickup/pickup.schemas.js";

const valid = {
  claimId: randomUUID(),
  code: "012345",
};

test("M3-U023: valid pickup request preserves leading zeros", () => {
  assert.deepEqual(
    verifyPickupSchema.parse(valid),
    valid,
  );
});

test("M3-U024: invalid pickup codes are rejected", () => {
  for (const code of [
    "",
    "12345",
    "1234567",
    "abcdef",
    "123 45",
    " 12345",
    123456,
    null,
    undefined,
  ]) {
    assert.equal(
      verifyPickupSchema.safeParse({
        ...valid,
        code,
      }).success,
      false,
    );
  }
});

test("M3-U025: invalid reservation identifier is rejected", () => {
  assert.equal(
    verifyPickupSchema.safeParse({
      ...valid,
      claimId: "invalid",
    }).success,
    false,
  );
});

test("M3-U026: unexpected verification fields are rejected", () => {
  assert.equal(
    verifyPickupSchema.safeParse({
      ...valid,
      donorId: randomUUID(),
      verified: true,
    }).success,
    false,
  );
});

test("M3-U027: collection request accepts an empty body", () => {
  assert.equal(
    confirmCollectionSchema.safeParse({}).success,
    true,
  );
});

test("M3-U028: collection request rejects client-controlled fields", () => {
  for (const body of [
    { quantity: 100 },
    { status: "COLLECTED" },
    { verified: true },
    { donorId: randomUUID() },
    null,
    [],
  ]) {
    assert.equal(
      confirmCollectionSchema.safeParse(body).success,
      false,
    );
  }
});
