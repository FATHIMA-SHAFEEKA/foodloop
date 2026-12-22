import type { z } from "zod";

import type {
  forgotPasswordFormSchema,
  resetPasswordFormSchema,
  changePasswordFormSchema,
} from "../schemas/account-security.schemas";

export type ForgotPasswordFormValues =
  z.infer<typeof forgotPasswordFormSchema>;

export type ResetPasswordFormValues =
  z.infer<typeof resetPasswordFormSchema>;

export type ChangePasswordFormValues =
  z.infer<typeof changePasswordFormSchema>;

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}