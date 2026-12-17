import { z } from "zod";

const nullableText = (max: number) =>
  z.string().trim().min(1).max(max).nullable();

const timestamp = z.iso.datetime({
  offset: true,
}).transform((value) => new Date(value));

export const editListingSchema = z.strictObject({
  categoryId: z.uuid().optional(),

  title: z.string()
    .trim()
    .min(1)
    .max(150)
    .optional(),

  description: z.string()
    .trim()
    .min(1)
    .max(5000)
    .optional(),

  dietaryType: z.enum([
    "VEGETARIAN",
    "NON_VEGETARIAN",
    "VEGAN",
    "OTHER",
    "UNKNOWN",
  ]).optional(),

  allergenInformation:
    z.string().trim().min(1).max(2000).optional(),

  storageInformation:
    z.string().trim().min(1).max(2000).optional(),

  handlingInstructions:
    z.string().trim().min(1).max(2000).optional(),

  totalQuantity: z.number()
    .int()
    .positive()
    .max(2147483647)
    .optional(),

  preparedAt:
    timestamp.nullable().optional(),

  packagedAt:
    timestamp.nullable().optional(),

  pickupDeadline:
    timestamp.optional(),

  publicLocation: z.string()
    .trim()
    .min(1)
    .max(150)
    .optional(),

  pickupAddress: z.string()
    .trim()
    .min(1)
    .max(500)
    .optional(),

  pickupInstructions:
    nullableText(2000).optional(),

  latitude: z.number()
    .min(-90)
    .max(90)
    .nullable()
    .optional(),

  longitude: z.number()
    .min(-180)
    .max(180)
    .nullable()
    .optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one editable field is required.",
  },
);

export const cancelListingSchema =
  z.strictObject({}).default({});

export type EditListingRequest =
  z.infer<typeof editListingSchema>;
