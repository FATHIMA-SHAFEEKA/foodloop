import { useAuth } from "../../features/auth/hooks/useAuth";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Card } from "../../components/ui/Card";

import {
  accountTokenSchema,
  forgotPasswordFormSchema,
  resetPasswordFormSchema,
} from "../../features/auth/schemas/account-security.schemas";

import {
  requestPasswordRecovery,
  resetPassword,
  verifyEmail,
} from "../../features/auth/services/account-security.service";

type SecurityMode = "forgot" | "reset" | "verify";

interface Props {
  mode: SecurityMode;
}

const titles: Record<SecurityMode, string> = {
  forgot: "Forgot your password?",
  reset: "Create a new password",
  verify: "Verify your email",
};

const descriptions: Record<SecurityMode, string> = {
  forgot:
    "Enter your registered email address to request a password reset link.",
  reset:
    "Choose a strong, unique password to secure your FoodLoop account.",
  verify:
    "Confirm your email address to complete account verification.",
};

const actions: Record<SecurityMode, string> = {
  forgot: "Send reset link",
  reset: "Reset password",
  verify: "Verify email",
};

function readToken(): string {
  const params = new URLSearchParams(
    window.location.hash.slice(1),
  );

  const values = params.getAll("token");

  if (values.length !== 1) {
    return "";
  }

  const result = accountTokenSchema.safeParse(values[0]);

  return result.success ? result.data : "";
}

export function AccountSecurityPage({ mode }: Props) {
  const { refreshSession } = useAuth();
  const [token, setToken] = useState(
    () => mode === "forgot" ? "" : readToken(),
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const busy = useRef(false);

  useEffect(() => {
    if (mode !== "forgot" && window.location.hash) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, [mode]);

  const invalidLink =
    mode !== "forgot" && !token && !success;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy.current || invalidLink || success) {
      return;
    }

    setError("");

    if (mode === "forgot") {
      const result = forgotPasswordFormSchema.safeParse({
        email,
      });

      if (!result.success) {
        setError("Enter a valid email address.");
        return;
      }
    }

    if (mode === "reset") {
      const result = resetPasswordFormSchema.safeParse({
        newPassword: password,
        confirmPassword: confirmation,
      });

      if (!result.success) {
        setError(
          result.error.issues[0]?.message ??
            "Check your new password.",
        );

        return;
      }
    }

    busy.current = true;
    setPending(true);

    try {
      if (mode === "forgot") {
        await requestPasswordRecovery(email);
      } else if (mode === "reset") {
        await resetPassword({
          token,
          newPassword: password,
        });
      } else {
        await verifyEmail(token);
      }

      setSuccess(true);

      if (mode === "reset" || mode === "verify") {
        await refreshSession();
      }
      setToken("");
      setEmail("");
    } catch {
      setError(
        mode === "forgot"
          ? "Unable to complete the request. Please try again later."
          : "Unable to confirm this request. The link may have expired or the operation may already have completed.",
      );
    } finally {
      setPassword("");
      setConfirmation("");
      setPending(false);
      busy.current = false;
    }
  }

  return (
    <section className="mx-auto flex min-h-[65vh] w-full max-w-lg items-center px-4 py-12">
      <Card className="w-full space-y-6 p-6 sm:p-8">
        <header className="space-y-2">
          <p className="text-sm font-semibold text-brand">
            Account security
          </p>

          <h1 className="text-heading-2 font-bold text-content">
            {titles[mode]}
          </h1>

          <p className="text-sm leading-relaxed text-content-secondary">
            {descriptions[mode]}
          </p>
        </header>

        {success ? (
          <div className="space-y-5">
            <div
              role="status"
              className="rounded-control border border-green-200 bg-green-50 p-4 text-sm text-green-900"
            >
              {mode === "forgot"
                ? "If the account is eligible, an email will be sent with further instructions."
                : mode === "reset"
                  ? "Your password has been updated. Sign in again using your new password."
                  : "Your email address has been verified successfully."}
            </div>

            <Link
              to="/login"
              className="block text-center font-semibold text-brand underline"
            >
              Continue to sign in
            </Link>
          </div>
        ) : invalidLink ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm text-error">
              This security link is missing or invalid.
              Open the original email link or request a new one.
            </p>

            <Link
              to={mode === "reset" ? "/forgot-password" : "/login"}
              className="font-semibold text-brand underline"
            >
              {mode === "reset"
                ? "Request a new reset link"
                : "Return to sign in"}
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-5"
            aria-busy={pending}
          >
            {mode === "forgot" && (
              <Input
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={pending}
                required
                maxLength={254}
              />
            )}

            {mode === "reset" && (
              <>
                <Input
                  label="New password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  helperText="Use at least 15 characters."
                  disabled={pending}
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
                  disabled={pending}
                  required
                  maxLength={128}
                />
              </>
            )}

            {mode === "verify" && (
              <p className="text-sm text-content-secondary">
                Select the button below to confirm your email.
              </p>
            )}

            {error && (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            )}

            <Button
              type="submit"
              fullWidth
              isLoading={pending}
              disabled={pending}
            >
              {actions[mode]}
            </Button>

            <Link
              to="/login"
              className="block text-center text-sm font-semibold text-brand underline"
            >
              Back to sign in
            </Link>

            {mode === "reset" && (
              <Link
                to="/forgot-password"
                className="block text-center text-sm text-brand underline"
              >
                Request another reset link
              </Link>
            )}
          </form>
        )}
      </Card>
    </section>
  );
}