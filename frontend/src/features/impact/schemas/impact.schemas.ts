import { z } from "zod";

const countSchema = z.number().int().nonnegative();

const totalsSchema = z.object({
  portions: countSchema,
  completedCollections: countSchema,
});

export const personalImpactSchema = z.object({
  role: z.enum(["DONOR", "RECEIVER"]),

  lifetime: totalsSchema,

  currentMonth: totalsSchema.extend({
    startsAt: z.iso.datetime({ offset: true }),
  }),

  totalActivity: countSchema,

  activityType: z.enum([
    "LISTINGS_PUBLISHED",
    "RESERVATIONS_MADE",
  ]),

  generatedAt: z.iso.datetime({ offset: true }),
});

export const personalImpactResponseSchema = z.object({
  success: z.literal(true),
  data: personalImpactSchema,
});

export type PersonalImpact = z.infer<
  typeof personalImpactSchema
>;
