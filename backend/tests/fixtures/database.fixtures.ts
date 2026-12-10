
import { randomUUID } from "node:crypto";

export function createUserFixture(
  role: "DONOR" | "RECEIVER",
) {
  return {
    email: `${role.toLowerCase()}-${randomUUID()}@example.test`,
    passwordHash: "integration-test-placeholder",
    role,
  };
}

export function createCategoryFixture() {
  const id = randomUUID();

  return {
    name: `Test category ${id}`,
    slug: `test-category-${id}`,
    isActive: true,
  };
}

export function createListingFixture(
  donorId: string,
  categoryId: string,
) {
  return {
    donorId,
    categoryId,
    title: "Simulated food listing",
    description: "Automated integration test fixture.",
    dietaryType: "VEGETARIAN" as const,

    allergenInformation: "Simulated test information",
    storageInformation: "Simulated test information",
    handlingInstructions: "Simulated test information",

    totalQuantity: 10,
    availableQuantity: 10,
    reservedQuantity: 0,
    collectedQuantity: 0,
    unavailableQuantity: 0,

    pickupDeadline: new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    ),

    publicLocation: "Test location",
    pickupAddress: "Simulated pickup address",

    status: "ACTIVE" as const,
  };
}

export function createClaimFixture(
  listingId: string,
  receiverId: string,
) {
  return {
    listingId,
    receiverId,
    quantity: 2,
    acknowledgedAt: new Date(),
    status: "RESERVED" as const,
  };
}
