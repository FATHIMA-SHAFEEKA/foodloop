import { z } from "zod";

const pagination = {
  page: z.coerce.number()
    .int()
    .min(1)
    .max(100000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
};

export const listingIdSchema = z.strictObject({
  id: z.uuid(),
});

export const discoveryQuerySchema = z.strictObject({
  ...pagination,

  categoryId: z.uuid().optional(),

  search: z.string()
    .trim()
    .min(1)
    .max(150)
    .optional(),

  location: z.string()
    .trim()
    .min(1)
    .max(150)
    .optional(),

  dietaryType: z.enum([
    "VEGETARIAN",
    "NON_VEGETARIAN",
    "VEGAN",
    "OTHER",
    "UNKNOWN",
  ]).optional(),

  sort: z.enum([
    "newest",
    "deadline",
    "quantity",
  ]).default("newest"),
});

export const ownerListingQuerySchema = z.strictObject({
  ...pagination,

  status: z.enum([
    "ACTIVE",
    "COMPLETED",
    "EXPIRED",
    "CANCELLED",
  ]).optional(),
});

export type ListingIdInput =
  z.infer<typeof listingIdSchema>;

export type DiscoveryQueryInput =
  z.infer<typeof discoveryQuerySchema>;

export type OwnerListingQueryInput =
  z.infer<typeof ownerListingQuerySchema>;

export const claimsQuerySchema = z.strictObject({
  page: z.coerce.number()
    .int()
    .min(1)
    .max(100000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
});

export type ClaimsQueryInput =
  z.infer<typeof claimsQuerySchema>;
