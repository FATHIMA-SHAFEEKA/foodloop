import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import {
  toListingSummary,
} from "../../src/modules/listings/listing-summary.mapper.js";

function listingFixture() {
  return {
    id: randomUUID(),
    title: "Vegetable rice",
    dietaryType: "VEGETARIAN",
    availableQuantity: 40,
    publicLocation: "Colombo",
    pickupDeadline: new Date("2030-01-01T12:00:00Z"),
    category: {
      id: randomUUID(),
      name: "Cooked meals",
    },
    donor: {
      profile: {
        displayName: "Test donor",
        organizationName: "Test restaurant",
      },
    },
    pickupAddress: "Private simulated address",
    pickupInstructions: "Private simulated instructions",
    latitude: 6.9,
    longitude: 79.8,
    reservedQuantity: 5,
  };
}

test("M2-U042: prefers donor organization name", () => {
  assert.equal(
    toListingSummary(listingFixture()).donorName,
    "Test restaurant",
  );
});

test("M2-U043: falls back to donor display name", () => {
  const listing = listingFixture();

  assert.equal(toListingSummary({
    ...listing,
    donor: {
      profile: {
        displayName: "Test donor",
        organizationName: null,
      },
    },
  }).donorName, "Test donor");
});

test("M2-U044: handles missing donor profile", () => {
  assert.equal(toListingSummary({
    ...listingFixture(),
    donor: { profile: null },
  }).donorName, "Food donor");
});

test("M2-U045: maps category and availability fields", () => {
  const listing = listingFixture();
  const result = toListingSummary(listing);

  assert.equal(result.category, listing.category.name);
  assert.equal(result.categoryId, listing.category.id);
  assert.equal(result.availableQuantity, 40);
  assert.equal(result.availabilityStatus, "AVAILABLE");
});

test("M2-U046: excludes restricted and internal fields", () => {
  const result = toListingSummary(listingFixture());

  for (const field of [
    "pickupAddress",
    "pickupInstructions",
    "latitude",
    "longitude",
    "reservedQuantity",
    "donor",
  ]) {
    assert.equal(Object.hasOwn(result, field), false);
  }
});

test("M2-U047: preserves exact discovery summary contract", () => {
  const result = toListingSummary(listingFixture());

  assert.deepEqual(Object.keys(result).sort(), [
    "id",
    "title",
    "donorName",
    "category",
    "categoryId",
    "dietaryType",
    "availableQuantity",
    "publicLocation",
    "pickupDeadline",
    "availabilityStatus",
  ].sort());
});
