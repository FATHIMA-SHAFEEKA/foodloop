import { z } from "zod";

const id = z.uuid();
const dateTime = z.iso.datetime({ offset: true });
const quantity = z.number().int().positive();
const inventoryQuantity = z.number().int().nonnegative();

export const claimStatusSchema = z.enum([
  "RESERVED",
  "COLLECTED",
  "CANCELLED",
  "EXPIRED",
]);

const listingStatusSchema = z.enum([
  "ACTIVE",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
]);

const participantSchema = z.object({
  profile: z.object({
    displayName: z.string(),
    organizationName: z.string().nullable(),
  }).nullable(),
});

export const createdClaimSchema = z.object({
  id,
  listingId: id,
  quantity,
  status: z.literal("RESERVED"),
});

export const claimSummarySchema = z.object({
  id,
  listingId: id,
  quantity,
  status: claimStatusSchema,
  acknowledgedAt: dateTime,
  reservedAt: dateTime,
  cancelledAt: dateTime.nullable(),
  expiredAt: dateTime.nullable(),
  collectedAt: dateTime.nullable(),

  listing: z.object({
    id,
    title: z.string(),
    status: listingStatusSchema,
    publicLocation: z.string(),
    pickupDeadline: dateTime,
    donor: participantSchema,
  }),
});

export const claimDetailsSchema = claimSummarySchema.extend({
  receiver: participantSchema,

  pickupVerification: z.object({
    expiresAt: dateTime,
    verifiedAt: dateTime.nullable(),
    consumedAt: dateTime.nullable(),
    invalidatedAt: dateTime.nullable(),
    verificationExpiresAt: dateTime.nullable(),
  }).nullable(),

  collection: z.object({
    id,
    quantity,
    collectedAt: dateTime,
  }).nullable(),

  permissions: z.object({
    canCancel: z.boolean(),
    canViewPickup: z.boolean(),
    canVerifyPickup: z.boolean(),
  }),
});

const coordinateSchema = z.union([
  z.number(),
  z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number),
]).nullable();

export const pickupInformationSchema = z.object({
  claimId: id,
  listingId: id,
  title: z.string(),
  quantity,
  pickupAddress: z.string(),
  pickupInstructions: z.string().nullable(),
  latitude: coordinateSchema,
  longitude: coordinateSchema,
  pickupDeadline: dateTime,
  pickupCode: z.string().regex(/^[0-9]{6}$/),
  codeExpiresAt: dateTime,
});

export const pickupVerificationSchema = z.object({
  claimId: id,
  quantity,
  verifiedAt: dateTime,
  verificationExpiresAt: dateTime,
});

export const collectionResultSchema = z.object({
  claimId: id,
  status: z.literal("COLLECTED"),

  collection: z.object({
    id,
    claimId: id,
    quantity,
    collectedAt: dateTime,
  }),

  listing: z.object({
    id,
    status: listingStatusSchema,
    totalQuantity: inventoryQuantity,
    availableQuantity: inventoryQuantity,
    reservedQuantity: inventoryQuantity,
    collectedQuantity: inventoryQuantity,
    unavailableQuantity: inventoryQuantity,
  }),
});

export const cancelledClaimSchema = z.object({
  id,
  status: z.literal("CANCELLED"),
  cancelledAt: dateTime,
});

export function claimSuccessSchema<T extends z.ZodType>(
  data: T,
) {
  return z.object({
    success: z.literal(true),
    data,
  });
}

export const claimHistoryResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(claimSummarySchema),

  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});
