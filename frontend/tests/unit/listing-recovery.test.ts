import { describe, expect, it } from "vitest";

import {
  createListingSchema,
  createListingRequestSchema,
} from "../../src/features/listings/schemas/listing-input.schemas";

function payload() {
  return {
    title: "Vegetable rice meals",
    description: "Development test listing",
    categoryId: "22222222-2222-4222-8222-222222222222",
    dietaryType: "VEGETARIAN",
    totalQuantity: 40,
    allergenInformation: "Contains soy",
    storageInformation: "Test storage information",
    handlingInstructions: "Development testing only",
    preparedAt: null,
    packagedAt: null,
    pickupDeadline: new Date(Date.now() + 3600000).toISOString(),
    publicLocation: "Colombo",
    pickupAddress: "Development test address",
    pickupInstructions: null,
    latitude: null,
    longitude: null,
  };
}

describe("M2 publication recovery contracts", () => {
  it("M2-F076 accepts valid fresh publication", () => {
    expect(
      createListingSchema.safeParse(payload()).success,
    ).toBe(true);
  });

  it("M2-F077 rejects expired fresh publication", () => {
    const input = {
      ...payload(),
      pickupDeadline: "2020-01-01T10:00:00.000Z",
    };

    expect(
      createListingSchema.safeParse(input).success,
    ).toBe(false);
  });

  it("M2-F078 permits structural validation of an expired retry", () => {
    const input = {
      ...payload(),
      pickupDeadline: "2020-01-01T10:00:00.000Z",
    };

    expect(
      createListingRequestSchema.safeParse(input).success,
    ).toBe(true);
  });

  it("M2-F079 rejects malformed retry timestamps", () => {
    expect(
      createListingRequestSchema.safeParse({
        ...payload(),
        pickupDeadline: "invalid",
      }).success,
    ).toBe(false);
  });

  it("M2-F080 rejects invalid retry quantities", () => {
    expect(
      createListingRequestSchema.safeParse({
        ...payload(),
        totalQuantity: -1,
      }).success,
    ).toBe(false);
  });

  it("M2-F081 rejects unexpected ownership fields", () => {
    expect(
      createListingRequestSchema.safeParse({
        ...payload(),
        donorId: "unauthorized-donor",
      }).success,
    ).toBe(false);
  });

  it("M2-F082 preserves the original retry deadline", () => {
    const input = {
      ...payload(),
      pickupDeadline: "2020-01-01T10:00:37.123Z",
    };

    expect(
      createListingRequestSchema.parse(input).pickupDeadline,
    ).toBe(input.pickupDeadline);
  });
});
