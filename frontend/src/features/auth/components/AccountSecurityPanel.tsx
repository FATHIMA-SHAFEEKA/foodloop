import { useQuery } from "@tanstack/react-query";
import { getCurrentAccount } from "../services/auth.service";
import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";

import { useAuth } from "../hooks/useAuth";

import {
  changePasswordFormSchema,
} from "../schemas/account-security.schemas";

import {
  changePassword,
  resendVerificationEmail,
} from "../services/account-security.service";

interface Props {
  email: string;
}

export function AccountSecurityPanel({ email }: Props) {
  const { refreshSession, state } = useAuth();

  const userId = state.user?.id;

  const accountQuery = useQuery({
    queryKey: ["account-security", userId, "verification"],
    queryFn: ({ signal }) => getCurrentAccount(signal),
    enabled: Boolean(userId),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const account =
    accountQuery.data?.id === userId
      ? accountQuery.data
      : undefined;

  const verificationStatus =
    accountQuery.isError ||
    accountQuery.isPending ||
    !account ||
    account.emailVerifiedAt === undefined
      ? "unknown"
      : account.emailVerifiedAt === null
        ? "unverified"
        : "verified";

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [pending, setPending] = useState<
    "email" | "password" | null
  >(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const busy = useRef(false);

  async function resendEmail() {
    if (busy.current) return;

    busy.current = true;
    setPending("email");
    setFeedback(null);

    try {
      await resendVerificationEmail();

      setFeedback({
        type: "success",
        message:
          "If verification is required, check your email for further instructions.",
      });
    } catch {
      setFeedback({
        type: "error",
        message:
          "Unable to request verification. Please try again later.",
      });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  async function updatePassword(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy.current) return;

    setFeedback(null);

    const result = changePasswordFormSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword: confirmation,
    });

    if (!result.success) {
      setFeedback({
        type: "error",
        message:
          result.error.issues[0]?.message ??
          "Check your password information.",
      });

      return;
    }

    busy.current = true;
    setPending("password");

    try {
      await changePassword({
        currentPassword: result.data.currentPassword,
        newPassword: result.data.newPassword,
      });

      setFeedback({
        type: "success",
        message:
          "Password updated. Your previous sessions have been revoked. Please sign in again.",
      });

      await refreshSession();
    } catch {
      setFeedback({
        type: "error",
        message:
          "Unable to confirm the password change. Check your current password. If the change may have completed, try signing in with your new password.",
      });

      await refreshSession();
    } finally {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setPending(null);
      busy.current = false;
    }
  }

  return (
    <section
      aria-labelledby="account-security-heading"
      className="space-y-6 rounded-panel border border-border bg-background p-5 sm:p-6"
    >
      <header>
        <h2
          id="account-security-heading"
          className="text-lg font-semibold text-content"
        >
          Account security
        </h2>

        <p className="mt-2 text-sm text-content-secondary">
          Manage email verification and protect your account.
        </p>
      </header>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error"
              ? "rounded-control border border-red-200 bg-red-50 p-4 text-sm text-error"
              : "rounded-control border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          }
        >
          {feedback.message}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <h3 className="font-semibold text-content">
            Email verification
          </h3>

          <p className="mt-1 break-all text-sm text-content-secondary">
            {email}
          </p>

          <div className="mt-3" role="status">
            {verificationStatus === "verified" ? (
              <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-800">
                Verified
              </span>
            ) : verificationStatus === "unverified" ? (
              <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-900">
                Not verified
              </span>
            ) : (
              <span className="text-sm text-content-secondary">
                {accountQuery.isFetching
                  ? "Checking verification status..."
                  : "Verification status unavailable."}
              </span>
            )}
          </div>

          <p className="mt-3 text-sm text-content-secondary">
            {verificationStatus === "verified"
              ? "Your email address has been verified."
              : verificationStatus === "unverified"
                ? "Confirm your email address using the verification link."
                : "Refresh your verification status to check your account."}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {verificationStatus === "unverified" && (
            <Button
              type="button"
              variant="outline"
              disabled={pending !== null}
              isLoading={pending === "email"}
              onClick={() => void resendEmail()}
            >
              Resend verification email
            </Button>
          )}

          {verificationStatus !== "verified" && (
            <Button
              type="button"
              variant="ghost"
              disabled={pending !== null || accountQuery.isFetching}
              onClick={() => void accountQuery.refetch()}
            >
              Refresh status
            </Button>
          )}
        </div>
      </div>

      <form
        onSubmit={updatePassword}
        aria-busy={pending === "password"}
        className="space-y-5 border-t border-border pt-6"
      >
        <div>
          <h3 className="font-semibold text-content">
            Change password
          </h3>

          <p className="mt-2 text-sm text-content-secondary">
            Changing your password will sign you out
            of your existing sessions.
          </p>
        </div>

        <fieldset
          disabled={pending !== null}
          className="min-w-0 space-y-4"
        >
          <Input
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) =>
              setCurrentPassword(event.target.value)
            }
            required
            maxLength={128}
          />

          <Input
            label="New password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) =>
              setNewPassword(event.target.value)
            }
            helperText="Use at least 15 characters."
            required
            minLength={15}
            maxLength={128}
          />

          <Input
            label="Confirm new password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) =>
              setConfirmation(event.target.value)
            }
            required
            maxLength={128}
          />
        </fieldset>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={pending !== null}
            isLoading={pending === "password"}
          >
            Update password
          </Button>
        </div>
      </form>
    </section>
  );
}