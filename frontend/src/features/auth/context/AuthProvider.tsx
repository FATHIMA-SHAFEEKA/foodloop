
import type { ReactNode } from "react";

import { AuthContext } from "./auth-context";

import type {
  AuthContextValue,
} from "../types/auth.types";

interface AuthProviderProps {
  children: ReactNode;
}

const initialAuthContext: AuthContextValue = {
  state: {
    status: "unauthenticated",
    user: null,
  },
};

export function AuthProvider({
  children,
}: AuthProviderProps) {
  return (
    <AuthContext.Provider
      value={initialAuthContext}
    >
      {children}
    </AuthContext.Provider>
  );
}
