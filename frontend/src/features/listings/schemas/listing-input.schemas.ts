import { z } from "zod";
import { dietaryTypeSchema } from "./listing-response.schemas";

const text = (max: number) =>
  z.string().trim().min(1).max(max);

const timestamp = z.iso.datetime({ offset: true });

const listingFields = z.strictObject({
  title: text(150),
  description: text(5000),
  categoryId: z.uuid(),
  dietaryType: dietaryTypeSchema,
  allergenInformation: text(2000),
  storageInformation: text(2000),
  handlingInstructions: text(2000),
  totalQuantity: z.number().int().min(1).max(2147483647),
  preparedAt: timestamp.nullable().optional(),
  packagedAt: timestamp.nullable().optional(),
  pickupDeadline: timestamp,
  publicLocation: text(150),
  pickupAddress: text(500),
  pickupInstructions: text(2000).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

export const createListingRequestSchema = listingFields;

export const createListingSchema = createListingRequestSchema.superRefine(
  (data, ctx) => {
    const now = Date.now();

    if (Date.parse(data.pickupDeadline) <= now) {
      ctx.addIssue({
        code: "custom",
        path: ["pickupDeadline"],
        message: "Pickup deadline must be in the future.",
      });
    }

    for (const field of ["preparedAt", "packagedAt"] as const) {
      const value = data[field];

      if (value && Date.parse(value) > now) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: "Food timestamps cannot be in the future.",
        });
      }
    }

    if (
      data.preparedAt &&
      data.packagedAt &&
      Date.parse(data.packagedAt) < Date.parse(data.preparedAt)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["packagedAt"],
        message: "Packaging cannot precede preparation.",
      });
    }

    if ((data.latitude != null) !== (data.longitude != null)) {
      ctx.addIssue({
        code: "custom",
        path: ["latitude"],
        message: "Both coordinates must be provided together.",
      });
    }
  },
);

export const editListingSchema = listingFields
  .partial()
  .refine(
    (data) => Object.values(data).some(
      (value) => value !== undefined,
    ),
    { message: "At least one editable field is required." },
  );

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type EditListingInput = z.infer<typeof editListingSchema>;
