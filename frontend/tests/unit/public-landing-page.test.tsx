import { createAuthContextValue } from "../helpers/auth-context";
import { describe, expect, it } from "vitest";

import {
  fireEvent,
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

function renderLandingPage() {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ["/"],
  });

  render(
    <AuthContext.Provider value={createAuthContextValue(guest)}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return router;
}

describe("US-001 — Public landing page", () => {
  it("LP-001: communicates the platform purpose", async () => {
    renderLandingPage();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Surplus food, shared before it expires.",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        /FoodLoop connects surplus food donors with receivers/i,
      ),
    ).toBeInTheDocument();
  });

  it("LP-002: displays both available account roles", async () => {
    renderLandingPage();

    const roles = await screen.findByRole("region", {
      name: "Choose how you want to participate",
    });

    expect(
      within(roles).getByRole("link", {
        name: "I have surplus food",
      }),
    ).toHaveAttribute("href", "/register?role=donor");

    expect(
      within(roles).getByRole("link", {
        name: "I need food",
      }),
    ).toHaveAttribute("href", "/register?role=receiver");
  });

  it("LP-003: opens registration from the closing call to action", async () => {
    const router = renderLandingPage();

    const main = await screen.findByRole("main");

    fireEvent.click(
      within(main).getByRole("link", {
        name: "Get started",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Create your account",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/register",
    );
  });

  it("LP-004: opens login from the hero section", async () => {
    const router = renderLandingPage();

    const main = await screen.findByRole("main");

    fireEvent.click(
      within(main).getByRole("link", {
        name: "Sign in",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/login",
    );
  });

  it("LP-005: preselects donor registration from the hero", async () => {
    const router = renderLandingPage();

    fireEvent.click(
      await screen.findByRole("link", {
        name: "I have surplus food",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Create your account",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/register",
    );

    expect(router.state.location.search).toBe("?role=donor");
    expect(
      screen.getByRole("radio", { name: /Donor/i }),
    ).toBeChecked();
  });

  it("LP-006: preselects receiver registration from the hero", async () => {
    const router = renderLandingPage();

    fireEvent.click(
      await screen.findByRole("link", {
        name: "I need food",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Create your account",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/register",
    );

    expect(router.state.location.search).toBe("?role=receiver");
    expect(
      screen.getByRole("radio", { name: /Receiver/i }),
    ).toBeChecked();
  });

  it("LP-007: opens registration from public navigation", async () => {
    const router = renderLandingPage();

    const navigation = await screen.findByRole(
      "navigation",
      {
        name: "Public navigation",
      },
    );

    fireEvent.click(
      within(navigation).getByRole("link", {
        name: "Get started",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Create your account",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/register",
    );
  });

  it("LP-008: opens login from public navigation", async () => {
    const router = renderLandingPage();

    const navigation = await screen.findByRole(
      "navigation",
      {
        name: "Public navigation",
      },
    );

    fireEvent.click(
      within(navigation).getByRole("link", {
        name: "Sign in",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(
      "/login",
    );
  });

  it("LP-009: provides accessible page landmarks", async () => {
    renderLandingPage();

    expect(
      await screen.findByRole("banner"),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("navigation", {
        name: "Public navigation",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("main"),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("contentinfo"),
    ).toBeInTheDocument();
  });

  it("LP-010: provides a skip link targeting main content", async () => {
    renderLandingPage();

    const skipLink = await screen.findByRole(
      "link",
      {
        name: "Skip to content",
      },
    );

    expect(skipLink).toHaveAttribute(
      "href",
      "#main-content",
    );

    expect(
      screen.getByRole("main"),
    ).toHaveAttribute(
      "id",
      "main-content",
    );
  });
});
