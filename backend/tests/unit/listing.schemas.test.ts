import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import {
  createListingSchema,
} from "../../src/modules/listings/listing.schemas.js";

function validListing() {
  return {
    title: "Surplus vegetable rice",
    description: "Simulated surplus food listing.",
    categoryId: randomUUID(),
    dietaryType: "VEGETARIAN",
    allergenInformation: "Contains soy.",
    storageInformation: "Keep refrigerated.",
    handlingInstructions: "Follow safe handling guidance.",
    totalQuantity: 40,
    publicLocation: "Colombo",
    pickupAddress: "Simulated private pickup address",
    pickupDeadline: new Date(
      Date.now() + 3600000,
    ).toISOString(),
  };
}

test("M2-U001: accepts a valid publication", () => {
  const result = createListingSchema.safeParse(validListing());

  assert.equal(result.success, true);
});

test("M2-U002: transforms pickup deadline into Date", () => {
  const result = createListingSchema.parse(validListing());

  assert.ok(result.pickupDeadline instanceof Date);
});

test("M2-U003: trims listing title", () => {
  const result = createListingSchema.parse({
    ...validListing(),
    title: "  Vegetable rice  ",
  });

  assert.equal(result.title, "Vegetable rice");
});

test("M2-U004: rejects zero quantity", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    totalQuantity: 0,
  }).success, false);
});

test("M2-U005: rejects negative quantity", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    totalQuantity: -5,
  }).success, false);
});

test("M2-U006: rejects fractional quantity", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    totalQuantity: 2.5,
  }).success, false);
});

test("M2-U007: rejects quantity above supported range", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    totalQuantity: 2147483648,
  }).success, false);
});

test("M2-U008: rejects missing allergen information", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    allergenInformation: undefined,
  }).success, false);
});

test("M2-U009: rejects unsupported dietary type", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    dietaryType: "INVALID",
  }).success, false);
});

test("M2-U010: rejects invalid category identifier", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    categoryId: "invalid",
  }).success, false);
});

test("M2-U011: rejects invalid deadline format", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    pickupDeadline: "not-a-date",
  }).success, false);
});

test("M2-U012: rejects server-controlled inventory", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    availableQuantity: 100,
  }).success, false);
});

test("M2-U013: rejects client-supplied donor identity", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    donorId: randomUUID(),
  }).success, false);
});

test("M2-U014: rejects incomplete coordinate pair", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    latitude: 6.9,
  }).success, false);
});

test("M2-U015: rejects coordinates outside valid bounds", () => {
  assert.equal(createListingSchema.safeParse({
    ...validListing(),
    latitude: 91,
    longitude: 79.8,
  }).success, false);
});
