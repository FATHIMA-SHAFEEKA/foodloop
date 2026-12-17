import type {
  AuthContextValue,
  AuthState,
} from "../../src/features/auth/types/auth.types";

export function createAuthContextValue(
  state: AuthState,
): AuthContextValue {
  return {
    state,

    login: async () => {
      throw new Error(
        "Login is not implemented in this authentication fixture.",
      );
    },

    logout: async () => {
      throw new Error(
        "Logout is not implemented in this authentication fixture.",
      );
    },

    refreshSession: async () => {
      throw new Error(
        "Session refresh is not implemented in this authentication fixture.",
      );
    },
  };
}