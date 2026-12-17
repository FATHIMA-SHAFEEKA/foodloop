
import type {
  UserProfile,
  UpdateProfileInput,
} from "../../auth/types/auth-api.types";

import type {
  ProfileFormValues,
} from "../schemas/profile-form.schemas";

export function toProfileFormValues(
  profile: UserProfile,
): ProfileFormValues {
  return {
    displayName: profile.displayName,
    phone: profile.phone ?? "",
    organizationName:
      profile.organizationName ?? "",
    organizationType:
      profile.organizationType ?? "",
    preferredLocation:
      profile.preferredLocation ?? "",
  };
}

export function toProfileUpdateInput(
  values: ProfileFormValues,
): UpdateProfileInput {
  return {
    displayName: values.displayName.trim(),

    phone:
      values.phone.trim() || null,

    organizationName:
      values.organizationName.trim() || null,

    organizationType:
      values.organizationType.trim() || null,

    preferredLocation:
      values.preferredLocation.trim() || null,
  };
}

export function getProfileInitials(
  displayName: string,
): string {
  const words = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "FL";
  }

  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}
