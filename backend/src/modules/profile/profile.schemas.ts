import { z } from "zod";

export const updateProfileSchema = z
  .strictObject({
    displayName: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .optional(),

    phone: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .nullable()
      .optional(),

    organizationName: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .nullable()
      .optional(),

    organizationType: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .nullable()
      .optional(),

    preferredLocation: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      Object.values(data).some(
        (value) => value !== undefined,
      ),
    {
      message:
        "At least one profile field must be provided.",
    },
  );

export type UpdateProfileInput = z.infer<
  typeof updateProfileSchema
>;