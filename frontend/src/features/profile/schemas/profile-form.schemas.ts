
import { z } from "zod";

export const profileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter your full name.")
    .max(120, "Full name must not exceed 120 characters."),

  phone: z
    .string()
    .trim()
    .max(32, "Phone number must not exceed 32 characters."),

  organizationName: z
    .string()
    .trim()
    .max(
      150,
      "Organization name must not exceed 150 characters.",
    ),

  organizationType: z
    .string()
    .trim()
    .max(
      80,
      "Organization type must not exceed 80 characters.",
    ),

  preferredLocation: z
    .string()
    .trim()
    .max(
      150,
      "Preferred location must not exceed 150 characters.",
    ),
});

export type ProfileFormValues = z.infer<
  typeof profileFormSchema
>;
