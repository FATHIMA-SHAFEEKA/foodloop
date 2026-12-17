import { z } from "zod";

import { authConfig } from "../../config/auth.js";

export const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

export const registerSchema = z.strictObject({
  email: normalizedEmailSchema,

  password: z
    .string()
    .min(authConfig.passwordMinLength)
    .max(authConfig.passwordMaxLength),

  displayName: z
    .string()
    .trim()
    .min(1)
    .max(120),

  role: z.enum([
    "DONOR",
    "RECEIVER",
  ]),

  phone: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .optional(),

  organizationName: z
    .string()
    .trim()
    .min(1)
    .max(150)
    .optional(),

  organizationType: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional(),
});

export type RegisterInput = z.infer<
  typeof registerSchema
>;

export const loginSchema = z.strictObject({
  email: normalizedEmailSchema,

  password: z
    .string()
    .min(1)
    .max(authConfig.passwordMaxLength),
});

export type LoginInput = z.infer<
  typeof loginSchema
>;