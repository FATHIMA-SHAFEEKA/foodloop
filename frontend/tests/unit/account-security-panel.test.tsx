import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  AccountSecurityPanel,
} from "../../src/features/auth/components/AccountSecurityPanel";

const mocks = vi.hoisted(() => ({
  changePassword: vi.fn(),
  refreshSession: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock(
  "../../src/features/auth/hooks/useAuth",
  () => ({
    useAuth: () => ({
      state: {
        user: {
          id: "account-security-fixture",
        },
      },

      refreshSession: mocks.refreshSession,
    }),
  }),
);

vi.mock(
  "../../src/features/auth/services/auth.service",
  () => ({
    getCurrentAccount: async () => ({
      id: "account-security-fixture",
      emailVerifiedAt: null,
    }),
  }),
);

vi.mock(
  "../../src/features/auth/services/account-security.service",
  () => ({
    changePassword: mocks.changePassword,
    resendVerificationEmail: vi.fn(),
  }),
);

vi.mock(
  "../../src/features/auth/utils/password-change-feedback",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("../../src/features/auth/utils/password-change-feedback")
    >();

    return {
      ...actual,
      redirectAfterPasswordChange: mocks.redirect,
    };
  },
);

let queryClient: QueryClient;

beforeEach(() => {
  mocks.changePassword.mockReset();
  mocks.refreshSession.mockReset();
  mocks.redirect.mockReset();

  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
});

function renderPanel(): void {
  render(
    <QueryClientProvider client={queryClient}>
      <AccountSecurityPanel email="fixture@example.test" />
    </QueryClientProvider>,
  );
}

function submitPasswordChange(): void {
  fireEvent.change(
    screen.getByLabelText(/^Current password/),
    {
      target: {
        value: "OriginalFixturePassword!123",
      },
    },
  );

  fireEvent.change(
    screen.getByLabelText(/^New password/),
    {
      target: {
        value: "UpdatedFixturePassword!456",
      },
    },
  );

  fireEvent.change(
    screen.getByLabelText(/^Confirm new password/),
    {
      target: {
        value: "UpdatedFixturePassword!456",
      },
    },
  );

  const form = screen
    .getByRole("button", {
      name: "Update password",
    })
    .closest("form");

  if (!form) {
    throw new Error("Password change form not found.");
  }

  fireEvent.submit(form);
}

function expectClearedPasswords(): void {
  for (const label of [
    "Current password",
    "New password",
    "Confirm new password",
  ]) {
    const input = screen.getByLabelText(
      new RegExp("^" + label),
    ) as HTMLInputElement;

    expect(input.value).toBe("");
  }
}

describe("Account security password change workflow", () => {
  it("SEC-F-Q011: rejected password preserves error feedback", async () => {
    mocks.changePassword.mockRejectedValue(
      new ApiError({
        kind: "authentication",
        code: "INVALID_CREDENTIALS",
        message: "Invalid credentials",
        status: 401,
      }),
    );

    renderPanel();
    submitPasswordChange();

    await waitFor(() => {
      expect(
        screen.getByRole("alert").textContent,
      ).toContain("current password");
    });

    expectClearedPasswords();

    expect(
      mocks.refreshSession,
    ).not.toHaveBeenCalled();

    expect(
      mocks.redirect,
    ).not.toHaveBeenCalled();
  });

  it("SEC-F-Q012: uncertain request does not redirect or claim success", async () => {
    mocks.changePassword.mockRejectedValue(
      new ApiError({
        kind: "network",
        code: "NETWORK_ERROR",
        message: "Network failure",
      }),
    );

    renderPanel();
    submitPasswordChange();

    await waitFor(() => {
      expect(
        screen.getByRole("alert").textContent,
      ).toContain("Unable to confirm");
    });

    expectClearedPasswords();

    expect(
      mocks.refreshSession,
    ).not.toHaveBeenCalled();

    expect(
      mocks.redirect,
    ).not.toHaveBeenCalled();
  });

  it("SEC-F-Q013: confirmed success redirects to sign-in", async () => {
    mocks.changePassword.mockResolvedValue(undefined);

    renderPanel();
    submitPasswordChange();

    await waitFor(() => {
      expect(
        mocks.redirect,
      ).toHaveBeenCalledTimes(1);
    });

    expect(
      mocks.changePassword,
    ).toHaveBeenCalledTimes(1);

    expectClearedPasswords();

    expect(
      mocks.refreshSession,
    ).not.toHaveBeenCalled();
  });
});
