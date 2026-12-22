import { useMutation } from "@tanstack/react-query";

import {
  requestPasswordRecovery,
  resendVerificationEmail,
  verifyEmail,
  resetPassword,
  changePassword,
} from "../services/account-security.service";

export function usePasswordRecovery() {
  return useMutation({
    mutationFn: requestPasswordRecovery,
    retry: false,
    gcTime: 0,
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: resendVerificationEmail,
    retry: false,
    gcTime: 0,
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: verifyEmail,
    retry: false,
    gcTime: 0,
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: resetPassword,
    retry: false,
    gcTime: 0,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
    retry: false,
    gcTime: 0,
  });
}