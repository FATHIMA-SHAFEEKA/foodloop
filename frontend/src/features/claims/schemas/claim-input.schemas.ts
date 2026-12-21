import { z } from "zod";

export const createClaimRequestSchema = z.object({
  listingId: z.uuid(),
  quantity: z.number().int().min(1).max(2147483647),
  acknowledged: z.literal(true),
}).strict();

export const verifyPickupRequestSchema = z.object({
  claimId: z.uuid(),
  code: z.string().regex(/^[0-9]{6}$/),
}).strict();

export const reservationFormSchema = z.object({
  quantity: z.number()
    .int()
    .min(1, "Reserve at least one portion.")
    .max(2147483647),

  acknowledged: z.boolean().refine(
    (value) => value,
    "Please acknowledge the food and pickup information.",
  ),
});

export type CreateClaimRequest = z.infer<
  typeof createClaimRequestSchema
>;

export type VerifyPickupRequest = z.infer<
  typeof verifyPickupRequestSchema
>;

export type ReservationFormValues = z.infer<
  typeof reservationFormSchema
>;
