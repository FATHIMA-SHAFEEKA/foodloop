import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import {
  editListingSchema,
  cancelListingSchema,
} from "../../src/modules/listings/listing-mutation.schemas.js";

test("M2-U031: accepts a partial quantity update", () => {
  assert.deepEqual(editListingSchema.parse({
    totalQuantity: 50,
  }), {
    totalQuantity: 50,
  });
});

test("M2-U032: accepts a partial title update", () => {
  assert.deepEqual(editListingSchema.parse({
    title: "Updated food listing",
  }), {
    title: "Updated food listing",
  });
});

test("M2-U033: rejects an empty edit request", () => {
  assert.equal(editListingSchema.safeParse({}).success, false);
});

test("M2-U034: rejects negative edited quantity", () => {
  assert.equal(editListingSchema.safeParse({
    totalQuantity: -1,
  }).success, false);
});

test("M2-U035: rejects client-controlled listing status", () => {
  assert.equal(editListingSchema.safeParse({
    status: "COMPLETED",
  }).success, false);
});

test("M2-U036: rejects client-controlled donor identity", () => {
  assert.equal(editListingSchema.safeParse({
    donorId: randomUUID(),
  }).success, false);
});

test("M2-U037: rejects client-controlled reserved inventory", () => {
  assert.equal(editListingSchema.safeParse({
    reservedQuantity: 0,
  }).success, false);
});

test("M2-U038: accepts an empty cancellation object", () => {
  assert.deepEqual(cancelListingSchema.parse({}), {});
});

test("M2-U039: defaults undefined cancellation body", () => {
  assert.deepEqual(cancelListingSchema.parse(undefined), {});
});

test("M2-U040: rejects explicit null cancellation body", () => {
  assert.equal(cancelListingSchema.safeParse(null).success, false);
});

test("M2-U041: rejects unsupported cancellation properties", () => {
  assert.equal(cancelListingSchema.safeParse({
    status: "CANCELLED",
  }).success, false);
});
