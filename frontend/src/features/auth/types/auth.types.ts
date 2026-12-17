import type { LoginInput } from "./auth-api.types";

export type UserRole = "DONOR" | "RECEIVER";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export type AuthState =
  | {
      status: "loading";
      user: null;
    }
  | {
      status: "unauthenticated";
      user: null;
    }
  | {
      status: "authenticated";
      user: AuthUser;
    }
  | {
      status: "error";
      user: null;
    };

export interface AuthContextValue {
  state: AuthState;
  login: (input: LoginInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}