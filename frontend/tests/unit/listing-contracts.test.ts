import { describe, expect, it } from "vitest";
import {
  createListingSchema,
} from "../../src/features/listings/schemas/listing-input.schemas";
import {
  listingSummarySchema,
  publicListingSchema,
  inventorySchema,
  paginatedSchema,
} from "../../src/features/listings/schemas/listing-response.schemas";
import {
  canModifyListing,
  isQuantityOnly,
  formatDateTime,
  formatQuantity,
} from "../../src/features/listings/utils/listing-format";
import {
  createIdempotencyKey,
} from "../../src/features/listings/utils/idempotency";

const listingId = "11111111-1111-4111-8111-111111111111";
const categoryId = "22222222-2222-4222-8222-222222222222";

function validInput() {
  return {
    title: "Fresh vegetable meals",
    description: "Freshly prepared surplus meals",
    categoryId,
    dietaryType: "VEGETARIAN" as const,
    allergenInformation: "Contains soy",
    storageInformation: "Keep refrigerated",
    handlingInstructions: "Follow donor instructions",
    totalQuantity: 40,
    preparedAt: new Date(Date.now() - 3600000).toISOString(),
    packagedAt: new Date(Date.now() - 1800000).toISOString(),
    pickupDeadline: new Date(Date.now() + 86400000).toISOString(),
    publicLocation: "Colombo",
    pickupAddress: "Private test address",
    pickupInstructions: null,
    latitude: null,
    longitude: null,
  };
}

function summary() {
  return {
    id: listingId,
    title: "Fresh vegetable meals",
    donorName: "Test donor",
    category: "Prepared meals",
    categoryId,
    dietaryType: "VEGETARIAN" as const,
    availableQuantity: 40,
    publicLocation: "Colombo",
    pickupDeadline: new Date(Date.now() + 86400000).toISOString(),
    availabilityStatus: "AVAILABLE" as const,
  };
}

function inventory() {
  return {
    id: listingId,
    status: "ACTIVE" as const,
    totalQuantity: 40,
    availableQuantity: 25,
    reservedQuantity: 10,
    collectedQuantity: 5,
    unavailableQuantity: 0,
  };
}

describe("M2 listing input validation", () => {
  it("M2-F001 accepts a valid publication", () => {
    expect(createListingSchema.safeParse(validInput()).success).toBe(true);
  });

  it.each([0, -1, 1.5, 2147483648])(
    "M2-F002 rejects invalid quantity %s",
    (totalQuantity) => {
      expect(
        createListingSchema.safeParse({
          ...validInput(),
          totalQuantity,
        }).success,
      ).toBe(false);
    },
  );

  it("M2-F003 rejects an empty title", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        title: " ",
      }).success,
    ).toBe(false);
  });

  it("M2-F004 rejects an invalid category identifier", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        categoryId: "invalid",
      }).success,
    ).toBe(false);
  });

  it("M2-F005 rejects an invalid dietary type", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        dietaryType: "INVALID",
      }).success,
    ).toBe(false);
  });

  it("M2-F006 rejects a past pickup deadline", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        pickupDeadline: new Date(Date.now() - 60000).toISOString(),
      }).success,
    ).toBe(false);
  });

  it("M2-F007 rejects future preparation timestamps", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        preparedAt: new Date(Date.now() + 60000).toISOString(),
      }).success,
    ).toBe(false);
  });

  it("M2-F008 rejects packaging before preparation", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        packagedAt: new Date(Date.now() - 7200000).toISOString(),
      }).success,
    ).toBe(false);
  });

  it("M2-F009 rejects incomplete coordinates", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        latitude: 6.9271,
        longitude: null,
      }).success,
    ).toBe(false);
  });

  it("M2-F010 rejects unexpected publication fields", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        donorId: listingId,
      }).success,
    ).toBe(false);
  });

  it("M2-F011 rejects a missing private pickup address", () => {
    expect(
      createListingSchema.safeParse({
        ...validInput(),
        pickupAddress: "",
      }).success,
    ).toBe(false);
  });
});

describe("M2 discovery response contracts", () => {
  it("M2-F012 accepts a valid discovery summary", () => {
    const fixture = summary();
    expect(listingSummarySchema.parse(fixture)).toEqual(fixture);
  });

  it("M2-F013 rejects negative available quantity", () => {
    expect(
      listingSummarySchema.safeParse({
        ...summary(),
        availableQuantity: -1,
      }).success,
    ).toBe(false);
  });

  it("M2-F014 rejects invalid availability status", () => {
    expect(
      listingSummarySchema.safeParse({
        ...summary(),
        availabilityStatus: "CANCELLED",
      }).success,
    ).toBe(false);
  });

  it("M2-F015 rejects invalid deadline format", () => {
    expect(
      listingSummarySchema.safeParse({
        ...summary(),
        pickupDeadline: "tomorrow",
      }).success,
    ).toBe(false);
  });

  it("M2-F016 excludes unexpected private discovery fields", () => {
    const parsed = listingSummarySchema.parse({
      ...summary(),
      pickupAddress: "Private address",
      pickupInstructions: "Private instructions",
      latitude: 6.9271,
      longitude: 79.8612,
    });

    expect(parsed).not.toHaveProperty("pickupAddress");
    expect(parsed).not.toHaveProperty("pickupInstructions");
    expect(parsed).not.toHaveProperty("latitude");
    expect(parsed).not.toHaveProperty("longitude");
  });

  it("M2-F017 excludes private fields from public details", () => {
    const input = validInput();

    const parsed = publicListingSchema.parse({
      id: listingId,
      title: input.title,
      description: input.description,
      dietaryType: input.dietaryType,
      allergenInformation: input.allergenInformation,
      storageInformation: input.storageInformation,
      handlingInstructions: input.handlingInstructions,
      availableQuantity: 40,
      preparedAt: input.preparedAt,
      packagedAt: input.packagedAt,
      pickupDeadline: input.pickupDeadline,
      publicLocation: input.publicLocation,
      status: "ACTIVE",
      createdAt: input.preparedAt,
      category: {
        id: categoryId,
        name: "Prepared meals",
        slug: "prepared-meals",
      },
      donor: {
        profile: {
          displayName: "Test donor",
          organizationName: null,
        },
      },
      pickupAddress: "Private address",
      pickupInstructions: "Private instructions",
      latitude: 6.9271,
      longitude: 79.8612,
    });

    expect(parsed).not.toHaveProperty("pickupAddress");
    expect(parsed).not.toHaveProperty("pickupInstructions");
    expect(parsed).not.toHaveProperty("latitude");
    expect(parsed).not.toHaveProperty("longitude");
  });

  it("M2-F018 accepts a paginated discovery response", () => {
    const response = {
      success: true,
      data: [summary()],
      meta: {
        page: 1,
        limit: 12,
        total: 1,
        totalPages: 1,
      },
    };

    expect(
      paginatedSchema(listingSummarySchema).parse(response),
    ).toEqual(response);
  });

  it("M2-F019 rejects missing pagination metadata", () => {
    expect(
      paginatedSchema(listingSummarySchema).safeParse({
        success: true,
        data: [summary()],
      }).success,
    ).toBe(false);
  });
});

describe("M2 inventory and lifecycle rules", () => {
  it("M2-F020 accepts valid inventory", () => {
    expect(inventorySchema.parse(inventory())).toEqual(inventory());
  });

  it("M2-F021 rejects negative reserved inventory", () => {
    expect(
      inventorySchema.safeParse({
        ...inventory(),
        reservedQuantity: -1,
      }).success,
    ).toBe(false);
  });

  it("M2-F022 permits editing active unexpired listings", () => {
    expect(
      canModifyListing({
        ...inventory(),
        pickupDeadline: new Date(Date.now() + 86400000).toISOString(),
      }),
    ).toBe(true);
  });

  it.each(["COMPLETED", "EXPIRED", "CANCELLED"] as const)(
    "M2-F023 prohibits editing %s listings",
    (status) => {
      expect(
        canModifyListing({
          ...inventory(),
          status,
          pickupDeadline: new Date(Date.now() + 86400000).toISOString(),
        }),
      ).toBe(false);
    },
  );

  it("M2-F024 prohibits editing past-deadline listings", () => {
    expect(
      canModifyListing({
        ...inventory(),
        pickupDeadline: new Date(Date.now() - 60000).toISOString(),
      }),
    ).toBe(false);
  });

  it("M2-F025 restricts listings with reservations", () => {
    expect(
      isQuantityOnly({
        ...inventory(),
        reservedQuantity: 10,
        collectedQuantity: 0,
      }),
    ).toBe(true);
  });

  it("M2-F026 restricts listings with collections", () => {
    expect(
      isQuantityOnly({
        ...inventory(),
        reservedQuantity: 0,
        collectedQuantity: 5,
      }),
    ).toBe(true);
  });

  it("M2-F027 permits unrestricted edits without commitments", () => {
    expect(
      isQuantityOnly({
        ...inventory(),
        reservedQuantity: 0,
        collectedQuantity: 0,
      }),
    ).toBe(false);
  });
});

describe("M2 formatting and request identifiers", () => {
  it("M2-F028 formats absent timestamps safely", () => {
    expect(formatDateTime(null)).toBe("Not specified");
  });

  it("M2-F029 formats invalid timestamps safely", () => {
    expect(formatDateTime("invalid")).toBe("Unavailable");
  });

  it("M2-F030 formats zero quantity", () => {
    expect(formatQuantity(0)).toBe("0");
  });

  it("M2-F031 generates valid idempotency identifiers", () => {
    expect(createIdempotencyKey()).toMatch(
      /^[A-Za-z0-9_-]{16,128}$/,
    );
  });

  it("M2-F032 generates distinct request identifiers", () => {
    const keys = Array.from(
      { length: 100 },
      () => createIdempotencyKey(),
    );

    expect(new Set(keys).size).toBe(100);
  });
});
