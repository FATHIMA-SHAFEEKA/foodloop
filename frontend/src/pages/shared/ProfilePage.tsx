import { Buildings, Check, UserCircle } from "@phosphor-icons/react";
import { AccountSecurityPanel } from "../../features/auth/components/AccountSecurityPanel";
import "../../styles/account-workspace.css";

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
    <div className="account-workspace">
      <header className="account-page-header">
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
        className="account-profile-hero"
      >
        <div className="account-profile-identity">
          <div
            aria-hidden="true"
            className="account-profile-avatar"
          >
            {getProfileInitials(
              profile.displayName,
            )}
          </div>

          <div className="min-w-0">
            <h2 className="account-profile-name">
              {profile.displayName}
            </h2>

            <p className="account-profile-email">
              {user.email}
            </p>

            <span className="account-profile-role">
              {roleLabel} account
            </span>
          </div>
        </div>
      </section>

      <div className="account-profile-grid">
        <form
          noValidate
          aria-busy={isSaving}
          onSubmit={handleSubmit(onSubmit)}
          className="account-panel account-profile-form"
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
            className="account-fields"
          >
            <legend className="account-form-legend">
              <UserCircle size={21} aria-hidden="true" /> Personal information
            </legend>

            <p className="text-sm text-content-secondary">
              Update your personal and contact
              details.
            </p>

            <div className="account-field-grid">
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
            className="account-fields account-organization-fields"
          >
            <legend className="account-form-legend">
              <Buildings size={21} aria-hidden="true" /> Organization information
            </legend>

            <p className="text-sm text-content-secondary">
              Optional details about your
              organization.
            </p>

            <div className="account-field-grid">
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

          <div className="account-profile-footer">
            {isDirty && <p className="account-unsaved">Unsaved changes</p>}
            <div className="account-form-actions">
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
                <Check size={18} aria-hidden="true" />
                {isSaving
                  ? "Saving changes..."
                  : "Save changes"}
              </Button>
            </div>
          </div>
        </form>

        <AccountSecurityPanel email={user.email} />
      </div>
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
