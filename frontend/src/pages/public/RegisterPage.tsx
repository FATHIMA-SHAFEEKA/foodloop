import { useState } from "react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  useForm,
  useWatch,
} from "react-hook-form";

import {
  zodResolver,
} from "@hookform/resolvers/zod";

import {
  HandHeart,
  UsersThree,
  WarningCircle,
} from "@phosphor-icons/react";

import {
  AuthPageLayout,
} from "../../features/auth/components/AuthPageLayout";

import {
  PasswordInput,
} from "../../features/auth/components/PasswordInput";

import {
  registerFormSchema,
  type RegisterFormValues,
} from "../../features/auth/schemas/auth-form.schemas";

import {
  registerAccount,
} from "../../features/auth/services/auth.service";

import type {
  RegisterInput,
} from "../../features/auth/types/auth-api.types";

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

const accountRoles = [
  {
    value: "DONOR",
    title: "Donor",
    description: "Share surplus food",
    icon: HandHeart,
  },
  {
    value: "RECEIVER",
    title: "Receiver",
    description: "Discover available food",
    icon: UsersThree,
  },
] as const;

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [submissionError, setSubmissionError] =
    useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),

    defaultValues: {
      role: searchParams.get("role") === "donor" ? "DONOR" : "RECEIVER",
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      phone: "",
      organizationName: "",
      organizationType: "",
    },

    mode: "onBlur",
  });

  const selectedRole = useWatch({
    control,
    name: "role",
  });

  async function onSubmit(
    values: RegisterFormValues,
  ) {
    setSubmissionError(null);

    const payload: RegisterInput = {
      role: values.role,
      displayName: values.displayName,
      email: values.email,
      password: values.password,
    };

    if (values.phone) {
      payload.phone = values.phone;
    }

    if (values.organizationName) {
      payload.organizationName =
        values.organizationName;
    }

    if (values.organizationType) {
      payload.organizationType =
        values.organizationType;
    }

    try {
      const account =
        await registerAccount(payload);

      navigate(ROUTES.LOGIN, {
        replace: true,

        state: {
          registered: true,
          email: account.email,
        },
      });
    } catch (error) {
      setSubmissionError(
        getAuthFormError(error, "register"),
      );
    }
  }

  return (
    <AuthPageLayout
      variant="registration"
      title="Create your account"
      description="Join a community making better use of surplus food."
    >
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
        <fieldset disabled={isSubmitting}>
          <legend className="mb-3 text-small font-semibold text-content">
            I want to join as
          </legend>

          <div className="grid grid-cols-2 gap-3">
            {accountRoles.map((role) => {
              const Icon = role.icon;

              const selected =
                selectedRole === role.value;

              return (
                <label
                  key={role.value}
                  className={[
                    "relative flex cursor-pointer flex-col gap-2 rounded-card border p-4 transition-colors",
                    "focus-within:ring-2 focus-within:ring-brand",
                    selected
                      ? "border-brand bg-brand-light"
                      : "border-control-border bg-background hover:border-brand",
                  ].join(" ")}
                >
                  <input
                    type="radio"
                    value={role.value}
                    className="absolute right-3 top-3 size-4 accent-brand"
                    {...register("role")}
                  />

                  <Icon
                    size={28}
                    className="text-brand"
                    aria-hidden="true"
                  />

                  <span className="font-semibold text-content">
                    {role.title}
                  </span>

                  <span className="text-caption text-content-secondary">
                    {role.description}
                  </span>
                </label>
              );
            })}
          </div>

          {errors.role?.message && (
            <p
              role="alert"
              className="mt-2 text-small text-error"
            >
              {errors.role.message}
            </p>
          )}
        </fieldset>

        <Input
          label="Full name"
          placeholder="Enter your name"
          autoComplete="name"
          maxLength={120}
          required
          disabled={isSubmitting}
          error={errors.displayName?.message}
          {...register("displayName")}
        />

        <Input
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={254}
          required
          disabled={isSubmitting}
          error={errors.email?.message}
          {...register("email")}
        />

        <PasswordInput
          label="Password"
          placeholder="Create a password"
          autoComplete="new-password"
          helperText="Use at least 15 characters."
          maxLength={128}
          required
          disabled={isSubmitting}
          error={errors.password?.message}
          {...register("password")}
        />

        <PasswordInput
          label="Confirm password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          maxLength={128}
          required
          disabled={isSubmitting}
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <fieldset
          disabled={isSubmitting}
          className="space-y-4 border-t border-border pt-5"
        >
          <legend className="pr-3 text-small font-semibold text-content">
            Additional information (optional)
          </legend>

          <Input
            label="Phone number"
            type="tel"
            placeholder="+94..."
            autoComplete="tel"
            maxLength={32}
            error={errors.phone?.message}
            {...register("phone")}
          />

          <Input
            label="Organization name"
            placeholder="Enter organization name"
            autoComplete="organization"
            maxLength={150}
            error={errors.organizationName?.message}
            {...register("organizationName")}
          />

          <Input
            label="Organization type"
            placeholder="e.g. Restaurant or charity"
            maxLength={80}
            error={errors.organizationType?.message}
            {...register("organizationType")}
          />
        </fieldset>

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting
            ? "Creating account..."
            : "Create account"}
        </Button>
      </form>

      <p className="mt-8 text-center text-small text-content-secondary">
        Already have an account?{" "}

        <Link
          to={ROUTES.LOGIN}
          className="font-semibold text-brand hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthPageLayout>
  );
}