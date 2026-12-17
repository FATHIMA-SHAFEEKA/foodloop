import { z } from "zod";

const requiredText = (max: number) =>
  z.string().trim().min(1).max(max);

const optionalDate = z
  .iso.datetime({ offset: true })
  .transform((value) => new Date(value))
  .nullable()
  .optional();

export const createListingSchema = z
  .strictObject({
    title: requiredText(150),

    description: requiredText(5000),

    categoryId: z.uuid(),

    dietaryType: z.enum([
      "VEGETARIAN",
      "NON_VEGETARIAN",
      "VEGAN",
      "OTHER",
      "UNKNOWN",
    ]),

    allergenInformation: requiredText(2000),

    storageInformation: requiredText(2000),

    handlingInstructions: requiredText(2000),

    totalQuantity: z
      .number()
      .int()
      .min(1)
      .max(2147483647),

    preparedAt: optionalDate,

    packagedAt: optionalDate,

    pickupDeadline: z
      .iso.datetime({ offset: true })
      .transform((value) => new Date(value)),

    publicLocation: requiredText(150),

    pickupAddress: requiredText(500),

    pickupInstructions: requiredText(2000)
      .nullable()
      .optional(),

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
  })
  .superRefine((data, ctx) => {
    const now = new Date();


    for (const field of ["preparedAt", "packagedAt"] as const) {
      const date = data[field];

      if (date && date > now) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: "Food preparation timestamps cannot be in the future.",
        });
      }
    }

    if (
      data.preparedAt &&
      data.packagedAt &&
      data.packagedAt < data.preparedAt
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["packagedAt"],
        message: "Packaging cannot precede preparation.",
      });
    }

    if (
      (data.latitude != null) !==
      (data.longitude != null)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["latitude"],
        message: "Both coordinates must be provided together.",
      });
    }
  });

export type CreateListingInput = z.infer<
  typeof createListingSchema
>;
