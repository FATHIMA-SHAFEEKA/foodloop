import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import {
  discoveryQuerySchema,
  ownerListingQuerySchema,
  listingIdSchema,
  claimsQuerySchema,
} from "../../src/modules/listings/listing-query.schemas.js";

test("M2-U016: applies discovery pagination defaults", () => {
  const result = discoveryQuerySchema.parse({});

  assert.equal(result.page, 1);
  assert.equal(result.limit, 20);
  assert.equal(result.sort, "newest");
});

test("M2-U017: converts pagination query strings", () => {
  const result = discoveryQuerySchema.parse({
    page: "2",
    limit: "10",
  });

  assert.equal(result.page, 2);
  assert.equal(result.limit, 10);
});

test("M2-U018: rejects invalid page number", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    page: "0",
  }).success, false);
});

test("M2-U019: rejects excessive page size", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    limit: "101",
  }).success, false);
});

test("M2-U020: rejects fractional page number", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    page: "1.5",
  }).success, false);
});

test("M2-U021: accepts valid category filter", () => {
  const categoryId = randomUUID();

  assert.equal(discoveryQuerySchema.parse({
    categoryId,
  }).categoryId, categoryId);
});

test("M2-U022: rejects invalid category filter", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    categoryId: "invalid",
  }).success, false);
});

test("M2-U023: trims discovery search text", () => {
  assert.equal(discoveryQuerySchema.parse({
    search: "  rice  ",
  }).search, "rice");
});

test("M2-U024: accepts supported sorting options", () => {
  for (const sort of ["newest", "deadline", "quantity"]) {
    assert.equal(discoveryQuerySchema.safeParse({
      sort,
    }).success, true);
  }
});

test("M2-U025: rejects unsupported sorting option", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    sort: "invalid",
  }).success, false);
});

test("M2-U026: rejects unsupported discovery properties", () => {
  assert.equal(discoveryQuerySchema.safeParse({
    donorId: randomUUID(),
  }).success, false);
});

test("M2-U027: accepts supported owner listing statuses", () => {
  for (const status of [
    "ACTIVE",
    "COMPLETED",
    "EXPIRED",
    "CANCELLED",
  ]) {
    assert.equal(ownerListingQuerySchema.safeParse({
      status,
    }).success, true);
  }
});

test("M2-U028: validates listing UUID parameters", () => {
  assert.equal(listingIdSchema.safeParse({
    id: randomUUID(),
  }).success, true);

  assert.equal(listingIdSchema.safeParse({
    id: "invalid",
  }).success, false);
});

test("M2-U029: applies associated claims pagination defaults", () => {
  assert.deepEqual(claimsQuerySchema.parse({}), {
    page: 1,
    limit: 20,
  });
});

test("M2-U030: rejects invalid claims pagination", () => {
  assert.equal(claimsQuerySchema.safeParse({
    limit: "0",
  }).success, false);
});
