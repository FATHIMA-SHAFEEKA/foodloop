import { EnvelopeSimple, LockKey, ShieldCheck, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import "../../../styles/account-workspace.css";
import {
  getPasswordChangeError,
  redirectAfterPasswordChange,
} from "../utils/password-change-feedback";

import { useQuery } from "@tanstack/react-query";
import { getCurrentAccount } from "../services/auth.service";
import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "../../../components/ui/Button";
import { PasswordInput } from "./PasswordInput";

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
  const { state } = useAuth();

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

  const [passwordAttempt, setPasswordAttempt] = useState(0);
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

    } catch (error) {
      setFeedback({
        type: "error",
        message: getPasswordChangeError(error),
      });

      return;
    } finally {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setPasswordAttempt((value) => value + 1);
      setPending(null);
      busy.current = false;
    }

    setFeedback({
      type: "success",
      message:
        "Password updated. Please sign in again.",
    });

    redirectAfterPasswordChange();
  }

  return (
    <section
      aria-labelledby="account-security-heading"
      className="account-panel account-security-panel"
    >
      <header className="account-section-heading">
        <span className="account-icon"><ShieldCheck size={23} aria-hidden="true" /></span>
        <div>
          <h2 id="account-security-heading">Account security</h2>
          <p>Manage email verification and protect your account.</p>
        </div>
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

      <div className="account-security-email">
        <div>
          <h3 className="account-security-subheading">
            <EnvelopeSimple size={21} aria-hidden="true" /> Email verification
          </h3>

          <p className="account-security-address">
            {email}
          </p>

          <div className="mt-3" role="status">
            {verificationStatus === "verified" ? (
              <span className="account-status account-status-success">
                <CheckCircle size={16} aria-hidden="true" /> Verified
              </span>
            ) : verificationStatus === "unverified" ? (
              <span className="account-status account-status-warning">
                <WarningCircle size={16} aria-hidden="true" /> Not verified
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

        <div className="account-security-actions">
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
        className="account-password-form"
      >
        <div>
          <h3 className="account-security-subheading">
            <LockKey size={21} aria-hidden="true" /> Change password
          </h3>

          <p className="account-security-notice">
            Changing your password will sign you out
            of your existing sessions.
          </p>
        </div>

        <fieldset
          disabled={pending !== null}
          className="min-w-0 space-y-4"
        >
          <PasswordInput
            label="Current password"
            key={`currentPassword-${passwordAttempt}`}
            name="currentPassword"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) =>
              setCurrentPassword(event.target.value)
            }
            disabled={pending !== null}
            required
            maxLength={128}
          />

          <PasswordInput
            label="New password"
            key={`newPassword-${passwordAttempt}`}
            name="newPassword"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) =>
              setNewPassword(event.target.value)
            }
            helperText="Use at least 15 characters."
            disabled={pending !== null}
            required
            minLength={15}
            maxLength={128}
          />

          <PasswordInput
            label="Confirm new password"
            key={`confirmPassword-${passwordAttempt}`}
            name="confirmPassword"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) =>
              setConfirmation(event.target.value)
            }
            disabled={pending !== null}
            required
            maxLength={128}
          />
        </fieldset>

        <div className="account-security-actions">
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
