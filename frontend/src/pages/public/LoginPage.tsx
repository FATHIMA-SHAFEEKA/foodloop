import {
  hasPasswordChangeNotice,
} from "../../features/auth/utils/password-change-feedback";

import { useState } from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import { useForm } from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  CheckCircle,
  WarningCircle,
} from "@phosphor-icons/react";

import {
  AuthPageLayout,
} from "../../features/auth/components/AuthPageLayout";

import {
  PasswordInput,
} from "../../features/auth/components/PasswordInput";

import {
  useAuth,
} from "../../features/auth/hooks/useAuth";

import {
  loginFormSchema,
  type LoginFormValues,
} from "../../features/auth/schemas/auth-form.schemas";

import {
  getAuthFormError,
} from "../../features/auth/utils/auth-form-error";

import {
  Input,
} from "../../components/ui/Input";

import {
  Button,
} from "../../components/ui/Button";

import {
  ROUTES,
} from "../../app/route-paths";

function getRegistrationState(state: unknown) {
  if (
    typeof state !== "object" ||
    state === null
  ) {
    return {
      registered: false,
      email: "",
    };
  }

  return {
    registered:
      "registered" in state &&
      state.registered === true,

    email:
      "email" in state &&
      typeof state.email === "string"
        ? state.email
        : "",
  };
}

export function LoginPage() {
  const location = useLocation();

  const passwordChanged = hasPasswordChangeNotice(
    location.search,
  );

  const { login } = useAuth();

  const registration =
    getRegistrationState(location.state);

  const [submissionError, setSubmissionError] =
    useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),

    defaultValues: {
      email: registration.email,
      password: "",
    },

    mode: "onBlur",
  });

  async function onSubmit(
    values: LoginFormValues,
  ) {
    setSubmissionError(null);

    try {
      await login(values);
    } catch (error) {
      setSubmissionError(
        getAuthFormError(error, "login"),
      );
    }
  }

  return (
    <AuthPageLayout
      title="Welcome back"
      description="Sign in to your FoodLoop account and continue making a difference."
    >
      {passwordChanged && (
        <div
          role="status"
          className="mb-6 rounded-control border border-green-200 bg-green-50 p-4 text-small text-green-800"
        >
          If you have just changed your password,
          sign in using your updated password.
        </div>
      )}

      {registration.registered && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-control border border-green-200 bg-green-50 p-4 text-small text-green-800"
        >
          <CheckCircle
            size={22}
            className="shrink-0"
            aria-hidden="true"
          />

          <p>
            Your account has been created
            successfully. Sign in to continue.
          </p>
        </div>
      )}

      {submissionError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-control border border-red-200 bg-red-50 p-4 text-small text-error"
        >
          <WarningCircle
            size={22}
            className="shrink-0"
            aria-hidden="true"
          />

          <p>{submissionError}</p>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5"
        aria-busy={isSubmitting}
      >
        <Input
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={254}
          error={errors.email?.message}
          disabled={isSubmitting}
          required
          {...register("email")}
        />

        <PasswordInput
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          maxLength={128}
          error={errors.password?.message}
          disabled={isSubmitting}
          required
          {...register("password")}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-brand hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting
            ? "Signing in..."
            : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 text-center text-small text-content-secondary">
        New to FoodLoop?{" "}

        <Link
          to={ROUTES.REGISTER}
          className="font-semibold text-brand hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthPageLayout>
  );
}
