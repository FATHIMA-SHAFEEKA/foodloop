import { z } from "zod";

export const accountTokenSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{43}$/,
    "This security link is invalid.",
  );

export const newPasswordSchema = z
  .string()
  .min(15, "Use at least 15 characters.")
  .max(128, "Use no more than 128 characters.");

export const forgotPasswordFormSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
});

export const resetPasswordFormSchema = z.object({
  newPassword: newPasswordSchema,
  confirmPassword: z.string(),
}).refine(
  (value) => value.newPassword === value.confirmPassword,
  {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  },
);

export const changePasswordFormSchema = z.object({
  currentPassword: z.string()
    .min(1, "Enter your current password.")
    .max(128),

  newPassword: newPasswordSchema,
  confirmPassword: z.string(),
}).refine(
  (value) => value.newPassword === value.confirmPassword,
  {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  },
).refine(
  (value) => value.currentPassword !== value.newPassword,
  {
    path: ["newPassword"],
    message: "Choose a different password.",
  },
);

export const messageResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    message: z.string().min(1),
  }),
});

export const verificationResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    emailVerified: z.literal(true),
  }),
});

export const passwordUpdateResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    passwordUpdated: z.literal(true),
    requiresLogin: z.literal(true),
  }),
});