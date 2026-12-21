import { z } from "zod";

const id = z.uuid();
const quantity = z.number().int().nonnegative();
const timestamp = z.iso.datetime({ offset: true });

export const dietaryTypeSchema = z.enum([
  "VEGETARIAN",
  "NON_VEGETARIAN",
  "VEGAN",
  "OTHER",
  "UNKNOWN",
]);

export const listingStatusSchema = z.enum([
  "ACTIVE",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
]);

export const claimStatusSchema = z.enum([
  "RESERVED",
  "COLLECTED",
  "CANCELLED",
  "EXPIRED",
]);

export const categorySchema = z.object({
  id,
  name: z.string(),
  slug: z.string(),
});

const profileSchema = z.object({
  displayName: z.string(),
  organizationName: z.string().nullable(),
}).nullable();

const participantSchema = z.object({
  profile: profileSchema,
});

export const inventorySchema = z.object({
  id,
  status: listingStatusSchema,
  totalQuantity: quantity,
  availableQuantity: quantity,
  reservedQuantity: quantity,
  collectedQuantity: quantity,
  unavailableQuantity: quantity,
});

export const listingSummarySchema = z.object({
  id,
  title: z.string(),
  donorName: z.string(),
  category: z.string(),
  categoryId: id,
  dietaryType: dietaryTypeSchema,
  availableQuantity: quantity,
  publicLocation: z.string(),
  pickupDeadline: timestamp,
  availabilityStatus: z.literal("AVAILABLE"),
});

export const publicListingSchema = z.object({
  id,
  title: z.string(),
  description: z.string(),
  dietaryType: dietaryTypeSchema,
  allergenInformation: z.string(),
  storageInformation: z.string(),
  handlingInstructions: z.string(),
  availableQuantity: quantity,
  preparedAt: timestamp.nullable(),
  packagedAt: timestamp.nullable(),
  publicLocation: z.string(),
  pickupDeadline: timestamp,
  status: listingStatusSchema,
  createdAt: timestamp,
  category: categorySchema,
  donor: participantSchema,
});

const coordinateSchema = z.union([
  z.number(),
  z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number),
]).nullable();

export const ownedListingSchema = publicListingSchema
  .extend(inventorySchema.shape)
  .extend({
    donorId: id,
    categoryId: id,
    pickupAddress: z.string(),
    pickupInstructions: z.string().nullable(),
    latitude: coordinateSchema,
    longitude: coordinateSchema,
    cancelledAt: timestamp.nullable(),
    expiredAt: timestamp.nullable(),
    completedAt: timestamp.nullable(),
    updatedAt: timestamp,
  });

export const publishedListingSchema = publicListingSchema
  .omit({ donor: true })
  .extend(inventorySchema.shape)
  .extend({
    donorId: id,
    categoryId: id,
    updatedAt: timestamp,
  });

export const cancelledListingSchema = inventorySchema.extend({
  cancelledAt: timestamp.nullable(),
});

export const associatedClaimSchema = z.object({
  id,
  quantity,
  status: claimStatusSchema,
  reservedAt: timestamp,
  collectedAt: timestamp.nullable(),
  cancelledAt: timestamp.nullable(),
  expiredAt: timestamp.nullable(),
  receiver: participantSchema,
});

const recentListingSchema = inventorySchema.extend({
  title: z.string(),
  pickupDeadline: timestamp,
  createdAt: timestamp,
});

const claimListingSchema = z.object({
  id,
  title: z.string(),
  pickupDeadline: timestamp,
});

const upcomingClaimSchema = z.object({
  id,
  quantity,
  status: z.literal("RESERVED"),
});

export const donorDashboardSchema = z.object({
  summary: z.object({
    activeListings: quantity,
    availablePortions: quantity,
    reservedPortions: quantity,
    collectedPortions: quantity,
    completedCollections: quantity,
  }),
  recentListings: z.array(recentListingSchema),
  upcomingClaims: z.array(upcomingClaimSchema.extend({
    listing: claimListingSchema,
    receiver: participantSchema,
  })),
});

export const receiverDashboardSchema = z.object({
  summary: z.object({
    availableListings: quantity,
    activeReservations: quantity,
    collectedPortions: quantity,
    completedCollections: quantity,
  }),
  recommendedListings: z.array(listingSummarySchema),
  upcomingClaims: z.array(upcomingClaimSchema.extend({
    reservedAt: timestamp,
    listing: claimListingSchema.extend({
      publicLocation: z.string(),
    }),
  })),
});

export function successSchema<T extends z.ZodType>(data: T) {
  return z.object({
    success: z.literal(true),
    data,
  });
}

export function paginatedSchema<T extends z.ZodType>(item: T) {
  return successSchema(z.array(item)).extend({
    meta: z.object({
      page: z.number().int().positive(),
      limit: z.number().int().positive(),
      total: quantity,
      totalPages: quantity,
    }),
  });
}
