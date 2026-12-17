import "@testing-library/jest-dom/vitest";

import {
  afterEach,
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
} from "@testing-library/react";

import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import { appRoutes } from "../../src/app/routes";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import type {
  AuthState,
} from "../../src/features/auth/types/auth.types";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

const donor: AuthState = {
  status: "authenticated",
  user: {
    id: "test-donor",
    email: "donor@example.test",
    role: "DONOR",
  },
};

const receiver: AuthState = {
  status: "authenticated",
  user: {
    id: "test-receiver",
    email: "receiver@example.test",
    role: "RECEIVER",
  },
};

function renderApplication(
  path: string,
  state: AuthState,
  locationState?: unknown,
) {
  const refreshSession = vi.fn(
    async () => {},
  );

  const context = {
    ...createAuthContextValue(state),
    refreshSession,
  };

  const router = createMemoryRouter(
    appRoutes,
    {
      initialEntries: [
        {
          pathname: path,
          state: locationState,
        },
      ],
    },
  );

  render(
    <AuthContext.Provider value={context}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return {
    router,
    refreshSession,
  };
}

afterEach(() => {
  cleanup();
});

describe("Guest-only authentication routes", () => {
  it("AUTH-F054 waits for session restoration", () => {
    renderApplication("/login", {
      status: "loading",
      user: null,
    });

    expect(
      screen.getByText(
        "Checking your session...",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Welcome back",
      }),
    ).not.toBeInTheDocument();
  });

  it("AUTH-F055 redirects authenticated donors away from login", async () => {
    const { router } = renderApplication(
      "/login",
      donor,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Donor dashboard",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/donor/dashboard");
  });

  it("AUTH-F056 redirects authenticated receivers away from registration", async () => {
    const { router } = renderApplication(
      "/register",
      receiver,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Receiver dashboard",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/receiver/dashboard");
  });

  it("AUTH-F057 restores an authorized requested destination", async () => {
    const { router } = renderApplication(
      "/login",
      donor,
      {
        from: {
          pathname: "/donor/listings",
          search: "?status=active",
        },
      },
    );

    expect(
      await screen.findByRole("heading", {
        name: "My listings",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/donor/listings");

    expect(
      router.state.location.search,
    ).toBe("?status=active");
  });

  it("AUTH-F058 provides session recovery when restoration fails", () => {
    const { refreshSession } =
      renderApplication("/login", {
        status: "error",
        user: null,
      });

    expect(
      screen.getByRole("heading", {
        name: "Unable to verify your session",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Welcome back",
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Try again",
      }),
    );

    expect(
      refreshSession,
    ).toHaveBeenCalledTimes(1);
  });
});