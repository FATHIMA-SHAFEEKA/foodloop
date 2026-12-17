import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email address is too long.")
  .pipe(
    z.email("Enter a valid email address."),
  );

export const loginFormSchema = z.object({
  email: emailSchema,

  password: z
    .string()
    .min(1, "Enter your password.")
    .max(128, "Password is too long."),
});

export const registerFormSchema = z
  .object({
    role: z.enum(["DONOR", "RECEIVER"]),

    displayName: z
      .string()
      .trim()
      .min(1, "Enter your name.")
      .max(120, "Name is too long."),

    email: emailSchema,

    password: z
      .string()
      .min(
        15,
        "Use at least 15 characters.",
      )
      .max(
        128,
        "Use no more than 128 characters.",
      ),

    confirmPassword: z
      .string()
      .min(1, "Confirm your password."),

    phone: z
      .string()
      .trim()
      .max(32, "Phone number is too long."),

    organizationName: z
      .string()
      .trim()
      .max(
        150,
        "Organization name is too long.",
      ),

    organizationType: z
      .string()
      .trim()
      .max(
        80,
        "Organization type is too long.",
      ),
  })
  .refine(
    (data) =>
      data.password === data.confirmPassword,
    {
      path: ["confirmPassword"],
      message: "Passwords do not match.",
    },
  );

export type LoginFormValues = z.infer<
  typeof loginFormSchema
>;

export type RegisterFormValues = z.infer<
  typeof registerFormSchema
>;