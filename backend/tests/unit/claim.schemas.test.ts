import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  createClaimSchema,
  claimIdSchema,
  cancelClaimSchema,
  ownClaimsQuerySchema,
} from "../../src/modules/claims/claim.schemas.js";

const validClaim = {
  listingId: randomUUID(),
  quantity: 10,
  acknowledged: true,
};

test("M3-U001: valid reservation input is accepted", () => {
  assert.equal(
    createClaimSchema.safeParse(validClaim).success,
    true,
  );
});

test("M3-U002: invalid listing identifier is rejected", () => {
  assert.equal(
    createClaimSchema.safeParse({
      ...validClaim,
      listingId: "invalid",
    }).success,
    false,
  );
});

test("M3-U003: zero and negative quantities are rejected", () => {
  for (const quantity of [0, -1, -100]) {
    assert.equal(
      createClaimSchema.safeParse({
        ...validClaim,
        quantity,
      }).success,
      false,
    );
  }
});

test("M3-U004: fractional quantities are rejected", () => {
  assert.equal(
    createClaimSchema.safeParse({
      ...validClaim,
      quantity: 1.5,
    }).success,
    false,
  );
});

test("M3-U005: numeric strings are rejected", () => {
  assert.equal(
    createClaimSchema.safeParse({
      ...validClaim,
      quantity: "10",
    }).success,
    false,
  );
});

test("M3-U006: quantity boundaries are enforced", () => {
  for (const quantity of [1, 2147483647]) {
    assert.equal(
      createClaimSchema.safeParse({
        ...validClaim,
        quantity,
      }).success,
      true,
    );
  }

  assert.equal(
    createClaimSchema.safeParse({
      ...validClaim,
      quantity: 2147483648,
    }).success,
    false,
  );
});

test("M3-U007: explicit acknowledgement is mandatory", () => {
  for (const acknowledged of [
    false,
    undefined,
    null,
    "true",
    1,
  ]) {
    assert.equal(
      createClaimSchema.safeParse({
        ...validClaim,
        acknowledged,
      }).success,
      false,
    );
  }
});

test("M3-U008: unexpected reservation fields are rejected", () => {
  assert.equal(
    createClaimSchema.safeParse({
      ...validClaim,
      status: "COLLECTED",
      receiverId: randomUUID(),
    }).success,
    false,
  );
});

test("M3-U009: claim route identifier must be a UUID", () => {
  assert.equal(
    claimIdSchema.safeParse({
      id: randomUUID(),
    }).success,
    true,
  );

  assert.equal(
    claimIdSchema.safeParse({
      id: "invalid",
    }).success,
    false,
  );
});

test("M3-U010: cancellation body must be empty", () => {
  assert.equal(
    cancelClaimSchema.safeParse({}).success,
    true,
  );

  assert.equal(
    cancelClaimSchema.safeParse({
      quantity: 10,
    }).success,
    false,
  );
});

test("M3-U011: reservation history pagination is normalized", () => {
  assert.deepEqual(
    ownClaimsQuerySchema.parse({}),
    {
      page: 1,
      limit: 20,
    },
  );

  assert.deepEqual(
    ownClaimsQuerySchema.parse({
      page: "2",
      limit: "50",
      status: "RESERVED",
    }),
    {
      page: 2,
      limit: 50,
      status: "RESERVED",
    },
  );
});

test("M3-U012: invalid history filters are rejected", () => {
  for (const query of [
    { page: 0 },
    { page: -1 },
    { page: 1000001 },
    { limit: 0 },
    { limit: 101 },
    { limit: 1.5 },
    { status: "INVALID" },
    { receiverId: randomUUID() },
  ]) {
    assert.equal(
      ownClaimsQuerySchema.safeParse(query).success,
      false,
    );
  }
});
