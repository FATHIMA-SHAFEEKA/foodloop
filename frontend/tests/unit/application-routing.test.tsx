import "@testing-library/jest-dom/vitest";

import { describe, expect, it } from "vitest";

import {
  render,
  screen,
  within,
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

const guest: AuthState = {
  status: "unauthenticated",
  user: null,
};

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
  state: AuthState = guest,
) {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [path],
  });

  const result = render(
    <AuthContext.Provider value={{ state }}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return {
    ...result,
    router,
  };
}

describe("Application routing", () => {
  it("renders the public landing page", async () => {
    renderApplication("/");

    expect(
      await screen.findByRole("heading", {
        name: "Good food deserves a second chance.",
      }),
    ).toBeInTheDocument();
  });

  it("renders the registration page", async () => {
    renderApplication("/register");

    expect(
      await screen.findByRole("heading", {
        name: "Create an account",
      }),
    ).toBeInTheDocument();
  });

  it("redirects guests away from donor routes", async () => {
    const { router } = renderApplication(
      "/donor/dashboard",
    );

    expect(
      await screen.findByRole("heading", {
        name: "Sign in",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe("/login");
  });

  it("redirects guests away from receiver routes", async () => {
    renderApplication("/receiver/browse");

    expect(
      await screen.findByRole("heading", {
        name: "Sign in",
      }),
    ).toBeInTheDocument();
  });

  it("protects shared profile routes", async () => {
    renderApplication("/profile");

    expect(
      await screen.findByRole("heading", {
        name: "Sign in",
      }),
    ).toBeInTheDocument();
  });

  it("renders the donor workspace", async () => {
    renderApplication("/donor/dashboard", donor);

    expect(
      await screen.findByRole("heading", {
        name: "Donor dashboard",
      }),
    ).toBeInTheDocument();

    const navigation = screen.getByRole("navigation", {
      name: "Desktop navigation",
    });

    expect(
      within(navigation).getByRole("link", {
        name: "My listings",
      }),
    ).toBeInTheDocument();

    expect(
      within(navigation).queryByRole("link", {
        name: "Browse food",
      }),
    ).not.toBeInTheDocument();
  });

  it("renders the receiver workspace", async () => {
    renderApplication("/receiver/dashboard", receiver);

    expect(
      await screen.findByRole("heading", {
        name: "Receiver dashboard",
      }),
    ).toBeInTheDocument();

    const navigation = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });

    expect(
      within(navigation).getByRole("link", {
        name: "Browse food",
      }),
    ).toBeInTheDocument();

    expect(
      within(navigation).queryByRole("link", {
        name: "My listings",
      }),
    ).not.toBeInTheDocument();
  });

  it("denies receivers access to donor pages", async () => {
    renderApplication("/donor/listings", receiver);

    expect(
      await screen.findByRole("heading", {
        name: "Access denied",
      }),
    ).toBeInTheDocument();
  });

  it("denies donors access to receiver pages", async () => {
    renderApplication("/receiver/browse", donor);

    expect(
      await screen.findByRole("heading", {
        name: "Access denied",
      }),
    ).toBeInTheDocument();
  });

  it("allows authenticated users to access their profile", async () => {
    renderApplication("/profile", receiver);

    expect(
      await screen.findByRole("heading", {
        name: "My profile",
      }),
    ).toBeInTheDocument();
  });

  it("renders a not-found page for unknown routes", async () => {
    renderApplication("/unknown-page");

    expect(
      await screen.findByRole("heading", {
        name: "Page not found",
      }),
    ).toBeInTheDocument();
  });
});
