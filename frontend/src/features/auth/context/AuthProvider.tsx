import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  AuthContext,
} from "./auth-context";

import type {
  AuthState,
  AuthUser,
} from "../types/auth.types";

import type {
  LoginInput,
} from "../types/auth-api.types";

import {
  getCurrentAccount,
  getCsrfToken,
  loginAccount,
  logoutAccount,
} from "../services/auth.service";

import {
  clearCsrfToken,
  setCsrfToken,
} from "../../../services/api-client";

import {
  ApiError,
} from "../../../services/api-error";

interface AuthProviderProps {
  children: ReactNode;
}

function isUnauthorized(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401
  );
}

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const queryClient = useQueryClient();

  const [state, setState] = useState<AuthState>({
    status: "loading",
    user: null,
  });

  const restorationRef =
    useRef<AbortController | null>(null);

  const operationRef = useRef(false);

  const mountedRef = useRef(false);

  const clearPrivateState = useCallback(() => {
    clearCsrfToken();
    queryClient.clear();
  }, [queryClient]);

  const restoreSession = useCallback(
    async (controller: AbortController) => {
      const { signal } = controller;

      try {
        const account =
          await getCurrentAccount(signal);

        if (signal.aborted) {
          return;
        }

        const { csrfToken } =
          await getCsrfToken(signal);

        if (signal.aborted) {
          return;
        }

        setCsrfToken(csrfToken);

        setState({
          status: "authenticated",
          user: {
            id: account.id,
            email: account.email,
            role: account.role,
          },
        });
      } catch (error) {
        if (signal.aborted) {
          return;
        }

        clearPrivateState();

        setState({
          status: isUnauthorized(error)
            ? "unauthenticated"
            : "error",
          user: null,
        });
      }
    },
    [clearPrivateState],
  );

  const refreshSession = useCallback(async () => {
    if (operationRef.current) {
      return;
    }

    restorationRef.current?.abort();

    const controller = new AbortController();

    restorationRef.current = controller;

    clearPrivateState();

    setState({
      status: "loading",
      user: null,
    });

    try {
      await restoreSession(controller);
    } finally {
      if (restorationRef.current === controller) {
        restorationRef.current = null;
      }
    }
  }, [clearPrivateState, restoreSession]);

  useEffect(() => {
    mountedRef.current = true;

    void refreshSession();

    return () => {
      mountedRef.current = false;
      restorationRef.current?.abort();
      clearCsrfToken();
    };
  }, [refreshSession]);

  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      if (
        operationRef.current ||
        restorationRef.current
      ) {
        throw new ApiError({
          kind: "unexpected",
          code: "AUTH_OPERATION_IN_PROGRESS",
          message:
            "Please wait for the current operation.",
        });
      }

      operationRef.current = true;

      clearPrivateState();

      let credentialsAccepted = false;

      try {
        const user = await loginAccount(input);

        credentialsAccepted = true;

        const { csrfToken } = await getCsrfToken();

        if (mountedRef.current) {
          setCsrfToken(csrfToken);

          setState({
            status: "authenticated",
            user,
          });
        }

        return user;
      } catch (error) {
        if (mountedRef.current) {
          clearPrivateState();

          setState({
            status:
              credentialsAccepted &&
              !isUnauthorized(error)
                ? "error"
                : "unauthenticated",
            user: null,
          });
        }

        throw error;
      } finally {
        operationRef.current = false;
      }
    },
    [clearPrivateState],
  );

  const logout = useCallback(async () => {
    if (
      operationRef.current ||
      restorationRef.current
    ) {
      throw new ApiError({
        kind: "unexpected",
        code: "AUTH_OPERATION_IN_PROGRESS",
        message:
          "Please wait for the current operation.",
      });
    }

    operationRef.current = true;

    try {
      try {
        const { csrfToken } = await getCsrfToken();

        if (mountedRef.current) {
          setCsrfToken(csrfToken);
        }
      } catch (error) {
        if (!isUnauthorized(error)) {
          throw error;
        }

        clearCsrfToken();
      }

      await logoutAccount();

      if (mountedRef.current) {
        clearPrivateState();

        setState({
          status: "unauthenticated",
          user: null,
        });
      }
    } catch (error) {
      if (mountedRef.current) {
        clearPrivateState();

        setState({
          status: "error",
          user: null,
        });
      }

      throw error;
    } finally {
      operationRef.current = false;
    }
  }, [clearPrivateState]);

  return (
    <AuthContext.Provider
      value={{
        state,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}