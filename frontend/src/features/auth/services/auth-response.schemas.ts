import { z } from "zod";

export const userRoleSchema = z.enum([
  "DONOR",
  "RECEIVER",
]);

export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  role: userRoleSchema,
});

export const registrationProfileSchema = z.object({
  displayName: z.string(),
  phone: z.string().nullable(),
  organizationName: z.string().nullable(),
  organizationType: z.string().nullable(),
});

export const userProfileSchema =
  registrationProfileSchema.extend({
    preferredLocation: z.string().nullable(),
    profileImageUrl: z.string().nullable(),
  });

export const registeredAccountSchema =
  authUserSchema.extend({
    profile: registrationProfileSchema,
  });

export const currentAccountSchema =
  authUserSchema.extend({
    emailVerifiedAt: z.iso.datetime({ offset: true }).nullable().optional(),
    profile: userProfileSchema.nullable(),
  });

export const csrfTokenSchema = z.object({
  csrfToken: z.string().regex(/^[a-f0-9]{64}$/),
});

export const registerResponseSchema = z.object({
  success: z.literal(true),
  data: registeredAccountSchema,
});

export const loginResponseSchema = z.object({
  success: z.literal(true),
  data: authUserSchema,
});

export const currentAccountResponseSchema =
  z.object({
    success: z.literal(true),
    data: currentAccountSchema,
  });

export const csrfTokenResponseSchema = z.object({
  success: z.literal(true),
  data: csrfTokenSchema,
});

export const profileResponseSchema = z.object({
  success: z.literal(true),
  data: userProfileSchema,
});