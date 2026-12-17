
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useAuth } from "../../features/auth/hooks/useAuth";

import type {
  AuthUser,
} from "../../features/auth/types/auth.types";

import type {
  UserProfile,
} from "../../features/auth/types/auth-api.types";

import {
  useProfile,
  useUpdateProfile,
} from "../../features/profile/hooks/useProfile";

import {
  profileFormSchema,
  type ProfileFormValues,
} from "../../features/profile/schemas/profile-form.schemas";

import {
  getProfileInitials,
  toProfileFormValues,
  toProfileUpdateInput,
} from "../../features/profile/utils/profile-form";

import {
  normalizeApiError,
} from "../../services/api-error";

import {
  LoadingState,
} from "../../components/feedback/LoadingState";

import {
  ErrorState,
} from "../../components/feedback/ErrorState";

import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";

interface ProfileEditorProps {
  user: AuthUser;
  profile: UserProfile;
}

function ProfileEditor({
  user,
  profile,
}: ProfileEditorProps) {
  const mutation = useUpdateProfile(user.id);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: {
      errors,
      isDirty,
      isSubmitting,
    },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: toProfileFormValues(profile),
    mode: "onBlur",
  });

  const isSaving =
    isSubmitting || mutation.isPending;

  const roleLabel =
    user.role === "DONOR"
      ? "Donor"
      : "Receiver";

  async function onSubmit(
    values: ProfileFormValues,
  ) {
    setFeedback(null);

    try {
      const updatedProfile =
        await mutation.mutateAsync(
          toProfileUpdateInput(values),
        );

      reset(
        toProfileFormValues(updatedProfile),
      );

      setFeedback({
        type: "success",
        message:
          "Your profile has been updated successfully.",
      });
    } catch (error) {
      const apiError =
        normalizeApiError(error);

      let message =
        "Unable to update your profile. Please try again.";

      if (apiError.kind === "network") {
        message =
          "Check your internet connection and try again.";
      }

      if (apiError.kind === "authentication") {
        message =
          "Your session may have expired. Please sign in again.";
      }

      if (apiError.kind === "validation") {
        message =
          "Please check your information and try again.";
      }

      setFeedback({
        type: "error",
        message,
      });
    }
  }

  function discardChanges() {
    reset(toProfileFormValues(profile));
    setFeedback(null);
    mutation.reset();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-heading-1 font-semibold text-content">
          My profile
        </h1>

        <p className="mt-2 text-sm text-content-secondary">
          Manage your personal information and
          account preferences.
        </p>
      </header>

      <section
        aria-label="Account summary"
        className="rounded-panel border border-border bg-background p-5 sm:p-6"
      >
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand-light text-xl font-semibold text-brand sm:size-20"
          >
            {getProfileInitials(
              profile.displayName,
            )}
          </div>

          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold text-content">
              {profile.displayName}
            </h2>

            <p className="mt-1 break-all text-sm text-content-secondary">
              {user.email}
            </p>

            <span className="mt-2 inline-flex rounded-full bg-brand-light px-3 py-1 text-xs font-medium text-brand">
              {roleLabel} account
            </span>
          </div>
        </div>
      </section>

      <form
        noValidate
        aria-busy={isSaving}
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-panel border border-border bg-background p-5 sm:p-6"
      >
        {feedback && (
          <div
            role={
              feedback.type === "error"
                ? "alert"
                : "status"
            }
            className={
              feedback.type === "error"
                ? "rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                : "rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
            }
          >
            {feedback.message}
          </div>
        )}

        <fieldset
          disabled={isSaving}
          className="min-w-0 space-y-4"
        >
          <legend className="text-lg font-semibold text-content">
            Personal information
          </legend>

          <p className="text-sm text-content-secondary">
            Update your personal and contact
            details.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              {...register("displayName")}
              label="Full name"
              autoComplete="name"
              maxLength={120}
              required
              error={errors.displayName?.message}
            />

            <Input
              label="Email address"
              type="email"
              value={user.email}
              readOnly
              helperText="Your account email is read-only."
            />

            <Input
              {...register("phone")}
              label="Phone number"
              type="tel"
              autoComplete="tel"
              maxLength={32}
              placeholder="Enter phone number"
              error={errors.phone?.message}
            />

            <Input
              {...register("preferredLocation")}
              label="Preferred location"
              maxLength={150}
              placeholder="e.g. Colombo"
              error={
                errors.preferredLocation?.message
              }
            />
          </div>
        </fieldset>

        <fieldset
          disabled={isSaving}
          className="min-w-0 space-y-4 border-t border-border pt-6"
        >
          <legend className="text-lg font-semibold text-content">
            Organization information
          </legend>

          <p className="text-sm text-content-secondary">
            Optional details about your
            organization.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              {...register("organizationName")}
              label="Organization name"
              autoComplete="organization"
              maxLength={150}
              placeholder="Enter organization name"
              error={
                errors.organizationName?.message
              }
            />

            <Input
              {...register("organizationType")}
              label="Organization type"
              maxLength={80}
              placeholder="e.g. Restaurant or charity"
              error={
                errors.organizationType?.message
              }
            />
          </div>
        </fieldset>

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || isSaving}
            onClick={discardChanges}
          >
            Discard changes
          </Button>

          <Button
            type="submit"
            disabled={!isDirty || isSaving}
          >
            {isSaving
              ? "Saving changes..."
              : "Save changes"}
          </Button>
        </div>
      </form>

      <section className="rounded-panel border border-border bg-background p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-content">
          Account security
        </h2>

        <p className="mt-2 text-sm text-content-secondary">
          Your email address and account role
          cannot be changed from this page.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-content-secondary">
              Account role
            </p>

            <p className="mt-1 font-medium text-content">
              {roleLabel}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-content-secondary">
              Authentication
            </p>

            <p className="mt-1 font-medium text-content">
              Password-protected account
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function AuthenticatedProfile({
  user,
}: {
  user: AuthUser;
}) {
  const query = useProfile(user.id);

  if (query.isPending) {
    return (
      <LoadingState message="Loading your profile..." />
    );
  }

  if (!query.data) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="Unable to load your profile"
          message="Please check your connection and try again."
        />

        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {query.isFetching
            ? "Retrying..."
            : "Try again"}
        </Button>
      </div>
    );
  }

  return (
    <ProfileEditor
      key={user.id}
      user={user}
      profile={query.data}
    />
  );
}

export function ProfilePage() {
  const { state } = useAuth();

  if (state.status === "loading") {
    return (
      <LoadingState message="Checking your session..." />
    );
  }

  if (state.status !== "authenticated") {
    return (
      <ErrorState
        title="Profile unavailable"
        message="Please sign in to access your profile."
      />
    );
  }

  return (
    <AuthenticatedProfile user={state.user} />
  );
}
