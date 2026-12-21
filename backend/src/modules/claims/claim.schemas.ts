import { z } from "zod";

export const claimStatusSchema = z.enum([
  "RESERVED",
  "COLLECTED",
  "CANCELLED",
  "EXPIRED",
]);

export const claimIdSchema = z.object({
  id: z.uuid(),
}).strict();

export const createClaimSchema = z.object({
  listingId: z.uuid(),

  quantity: z.number()
    .int()
    .min(1)
    .max(2147483647),

  acknowledged: z.literal(true),
}).strict();

export const cancelClaimSchema = z.object({}).strict();

export const ownClaimsQuerySchema = z.object({
  status: claimStatusSchema.optional(),

  page: z.coerce.number()
    .int()
    .min(1)
    .max(1000000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
}).strict();

export type CreateClaimInput =
  z.infer<typeof createClaimSchema>;

export type OwnClaimsQuery =
  z.infer<typeof ownClaimsQuerySchema>;

export type ClaimIdInput =
  z.infer<typeof claimIdSchema>;
