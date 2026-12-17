import "@testing-library/jest-dom/vitest";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  StrictMode,
  useEffect,
} from "react";

import {
  AuthProvider,
} from "../../src/features/auth/context/AuthProvider";

import {
  useAuth,
} from "../../src/features/auth/hooks/useAuth";

import * as authService from "../../src/features/auth/services/auth.service";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  clearCsrfToken,
} from "../../src/services/api-client";

import type {
  AuthUser,
} from "../../src/features/auth/types/auth.types";

import type {
  CurrentAccount,
  LoginInput,
} from "../../src/features/auth/types/auth-api.types";

vi.mock(
  "../../src/features/auth/services/auth.service",
  () => ({
    getCurrentAccount: vi.fn(),
    getCsrfToken: vi.fn(),
    loginAccount: vi.fn(),
    logoutAccount: vi.fn(),
  }),
);

const user: AuthUser = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  email: "receiver@example.test",
  role: "RECEIVER",
};

const account: CurrentAccount = {
  ...user,
  profile: null,
};

const csrfToken = "a".repeat(64);

const loginInput: LoginInput = {
  email: user.email,
  password: "FoodLoop-Test-Password-2026!",
};

const unauthorizedError = new ApiError({
  kind: "authentication",
  code: "AUTHENTICATION_REQUIRED",
  message: "Authentication is required.",
  status: 401,
});

const networkError = new ApiError({
  kind: "network",
  code: "NETWORK_ERROR",
  message: "Unable to connect to the server.",
});

let auth: ReturnType<typeof useAuth>;

function AuthConsumer() {
  const context = useAuth();

  useEffect(() => {
    auth = context;
  }, [context]);

  return (
    <div>
      <p data-testid="auth-status">
        {context.state.status}
      </p>

      {context.state.user && (
        <p data-testid="auth-email">
          {context.state.user.email}
        </p>
      )}
    </div>
  );
}

function renderProvider(strict = false) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  const application = (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    </QueryClientProvider>
  );

  const result = render(
    strict ? (
      <StrictMode>
        {application}
      </StrictMode>
    ) : (
      application
    ),
  );

  return {
    ...result,
    queryClient,
  };
}

async function expectStatus(
  status:
    | "loading"
    | "unauthenticated"
    | "authenticated"
    | "error",
) {
  await waitFor(() => {
    expect(
      screen.getByTestId("auth-status").textContent,
    ).toBe(status);

    expect(auth.state.status).toBe(status);
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(
    authService.getCurrentAccount,
  ).mockRejectedValue(unauthorizedError);

  vi.mocked(
    authService.getCsrfToken,
  ).mockResolvedValue({
    csrfToken,
  });

  vi.mocked(
    authService.loginAccount,
  ).mockResolvedValue(user);

  vi.mocked(
    authService.logoutAccount,
  ).mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  clearCsrfToken();
});

describe("Authentication provider", () => {
  it(
    "AUTH-F017: displays loading while restoring a session",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockImplementation(
        () => new Promise<CurrentAccount>(() => {}),
      );

      renderProvider();

      await expectStatus("loading");

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();
    },
  );

  it(
    "AUTH-F018: restores a valid authenticated session",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      renderProvider();

      await expectStatus("authenticated");

      expect(
        screen.getByTestId("auth-email"),
      ).toHaveTextContent(user.email);

      expect(
        authService.getCsrfToken,
      ).toHaveBeenCalledTimes(1);

      expect(auth.state.user).toEqual(user);
    },
  );

  it(
    "AUTH-F019: treats a missing session as unauthenticated",
    async () => {
      renderProvider();

      await expectStatus("unauthenticated");

      expect(
        authService.getCsrfToken,
      ).not.toHaveBeenCalled();

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();
    },
  );

  it(
    "AUTH-F020: distinguishes network failure from a missing session",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockRejectedValue(networkError);

      renderProvider();

      await expectStatus("error");

      expect(auth.state.user).toBeNull();

      expect(
        authService.getCsrfToken,
      ).not.toHaveBeenCalled();
    },
  );

  it(
    "AUTH-F021: does not expose an authenticated user when CSRF restoration fails",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      vi.mocked(
        authService.getCsrfToken,
      ).mockRejectedValue(networkError);

      renderProvider();

      await expectStatus("error");

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();

      expect(auth.state.user).toBeNull();
    },
  );

  it(
    "AUTH-F022: authenticates a user after successful login",
    async () => {
      renderProvider();

      await expectStatus("unauthenticated");

      await act(async () => {
        await expect(
          auth.login(loginInput),
        ).resolves.toEqual(user);
      });

      await expectStatus("authenticated");

      expect(
        authService.loginAccount,
      ).toHaveBeenCalledWith(loginInput);

      expect(
        authService.getCsrfToken,
      ).toHaveBeenCalledTimes(1);

      expect(
        screen.getByTestId("auth-email"),
      ).toHaveTextContent(user.email);
    },
  );

  it(
    "AUTH-F023: preserves invalid credential errors",
    async () => {
      const invalidCredentials = new ApiError({
        kind: "authentication",
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
        status: 401,
      });

      vi.mocked(
        authService.loginAccount,
      ).mockRejectedValue(invalidCredentials);

      renderProvider();

      await expectStatus("unauthenticated");

      await act(async () => {
        await expect(
          auth.login(loginInput),
        ).rejects.toBe(invalidCredentials);
      });

      await expectStatus("unauthenticated");

      expect(
        authService.getCsrfToken,
      ).not.toHaveBeenCalled();

      expect(auth.state.user).toBeNull();
    },
  );

  it(
    "AUTH-F024: handles CSRF failure after successful credentials",
    async () => {
      vi.mocked(
        authService.getCsrfToken,
      ).mockRejectedValue(networkError);

      renderProvider();

      await expectStatus("unauthenticated");

      await act(async () => {
        await expect(
          auth.login(loginInput),
        ).rejects.toBe(networkError);
      });

      await expectStatus("error");

      expect(
        authService.loginAccount,
      ).toHaveBeenCalledTimes(1);

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();
    },
  );

  it(
    "AUTH-F025: logs out and clears private cached data",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      const { queryClient } = renderProvider();

      await expectStatus("authenticated");

      queryClient.setQueryData(
        ["private-profile"],
        {
          email: user.email,
        },
      );

      expect(
        queryClient.getQueryData(
          ["private-profile"],
        ),
      ).toEqual({
        email: user.email,
      });

      await act(async () => {
        await auth.logout();
      });

      await expectStatus("unauthenticated");

      expect(
        authService.logoutAccount,
      ).toHaveBeenCalledTimes(1);

      expect(
        queryClient.getQueryData(
          ["private-profile"],
        ),
      ).toBeUndefined();

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();
    },
  );

  it(
    "AUTH-F026: handles failed logout without exposing private user state",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      vi.mocked(
        authService.logoutAccount,
      ).mockRejectedValue(networkError);

      const { queryClient } = renderProvider();

      await expectStatus("authenticated");

      queryClient.setQueryData(
        ["private-profile"],
        {
          email: user.email,
        },
      );

      await act(async () => {
        await expect(
          auth.logout(),
        ).rejects.toBe(networkError);
      });

      await expectStatus("error");

      expect(auth.state.user).toBeNull();

      expect(
        screen.queryByTestId("auth-email"),
      ).not.toBeInTheDocument();

      expect(
        queryClient.getQueryData(
          ["private-profile"],
        ),
      ).toBeUndefined();
    },
  );

  it(
    "AUTH-F027: clears authenticated state when a refreshed session has expired",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      const { queryClient } = renderProvider();

      await expectStatus("authenticated");

      queryClient.setQueryData(
        ["private-profile"],
        {
          email: user.email,
        },
      );

      vi.mocked(
        authService.getCurrentAccount,
      ).mockRejectedValue(unauthorizedError);

      await act(async () => {
        await auth.refreshSession();
      });

      await expectStatus("unauthenticated");

      expect(auth.state.user).toBeNull();

      expect(
        queryClient.getQueryData(
          ["private-profile"],
        ),
      ).toBeUndefined();
    },
  );

  it(
    "AUTH-F028: recovers from a temporary session restoration failure",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockRejectedValue(networkError);

      renderProvider();

      await expectStatus("error");

      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      await act(async () => {
        await auth.refreshSession();
      });

      await expectStatus("authenticated");

      expect(auth.state.user).toEqual(user);
    },
  );

  it(
    "AUTH-F029: aborts pending session restoration on unmount",
    async () => {
      let capturedSignal:
        | AbortSignal
        | undefined;

      vi.mocked(
        authService.getCurrentAccount,
      ).mockImplementation((signal) => {
        capturedSignal = signal;

        return new Promise<CurrentAccount>(
          () => {},
        );
      });

      const { unmount } = renderProvider();

      await waitFor(() => {
        expect(capturedSignal).toBeDefined();
      });

      expect(
        capturedSignal?.aborted,
      ).toBe(false);

      unmount();

      expect(
        capturedSignal?.aborted,
      ).toBe(true);
    },
  );

  it(
    "AUTH-F030: restores authentication correctly under React StrictMode",
    async () => {
      vi.mocked(
        authService.getCurrentAccount,
      ).mockResolvedValue(account);

      renderProvider(true);

      await expectStatus("authenticated");

      expect(auth.state.user).toEqual(user);

      expect(
        screen.getByTestId("auth-email"),
      ).toHaveTextContent(user.email);
    },
  );

  it(
    "AUTH-F031: prevents overlapping login operations",
    async () => {
      let resolveLogin!: (
        value: AuthUser,
      ) => void;

      const pendingLogin =
        new Promise<AuthUser>((resolve) => {
          resolveLogin = resolve;
        });

      vi.mocked(
        authService.loginAccount,
      ).mockReturnValue(pendingLogin);

      renderProvider();

      await expectStatus("unauthenticated");

      await act(async () => {
        const firstLogin =
          auth.login(loginInput);

        await expect(
          auth.login(loginInput),
        ).rejects.toMatchObject({
          code: "AUTH_OPERATION_IN_PROGRESS",
        });

        expect(
          authService.loginAccount,
        ).toHaveBeenCalledTimes(1);

        resolveLogin(user);

        await expect(
          firstLogin,
        ).resolves.toEqual(user);
      });

      await expectStatus("authenticated");

      expect(auth.state.user).toEqual(user);
    },
  );
});