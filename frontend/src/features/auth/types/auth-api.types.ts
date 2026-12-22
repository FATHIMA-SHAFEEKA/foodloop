import type {
  AuthUser,
  UserRole,
} from "./auth.types";

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  organizationName?: string;
  organizationType?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegistrationProfile {
  displayName: string;
  phone: string | null;
  organizationName: string | null;
  organizationType: string | null;
}

export interface UserProfile
  extends RegistrationProfile {
  preferredLocation: string | null;
  profileImageUrl: string | null;
}

export interface RegisteredAccount
  extends AuthUser {
  profile: RegistrationProfile;
}

export interface CurrentAccount
  extends AuthUser {
  emailVerifiedAt?: string | null;
  profile: UserProfile | null;
}

export interface CsrfTokenResponse {
  csrfToken: string;
}

export interface UpdateProfileInput {
  displayName?: string;
  phone?: string | null;
  organizationName?: string | null;
  organizationType?: string | null;
  preferredLocation?: string | null;
}