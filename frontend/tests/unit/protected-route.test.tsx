import { createAuthContextValue } from "../helpers/auth-context";
import { describe, expect, it } from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import {
  MemoryRouter,
  Routes,
  Route,
} from "react-router-dom";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import {
  ProtectedRoute,
} from "../../src/features/auth/components/ProtectedRoute";

import type {
  AuthState,
} from "../../src/features/auth/types/auth.types";

function renderProtectedRoute(state: AuthState) {
  return render(
    <AuthContext.Provider value={createAuthContextValue(state)}>
      <MemoryRouter
        initialEntries={["/donor/dashboard"]}
      >
        <Routes>
          <Route
            path="/login"
            element={<h1>Sign in</h1>}
          />

          <Route
            path="/access-denied"
            element={<h1>Access denied</h1>}
          />

          <Route
            element={
              <ProtectedRoute
                allowedRoles={["DONOR"]}
              />
            }
          >
            <Route
              path="/donor/dashboard"
              element={<h1>Donor dashboard</h1>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to login", async () => {
    renderProtectedRoute({
      status: "unauthenticated",
      user: null,
    });

    expect(
      await screen.findByRole("heading", {
        name: "Sign in",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Donor dashboard",
      }),
    ).not.toBeInTheDocument();
  });

  it("allows authenticated donors", () => {
    renderProtectedRoute({
      status: "authenticated",
      user: {
        id: "test-donor",
        email: "donor@example.test",
        role: "DONOR",
      },
    });

    expect(
      screen.getByRole("heading", {
        name: "Donor dashboard",
      }),
    ).toBeInTheDocument();
  });

  it("denies receivers access to donor routes", async () => {
    renderProtectedRoute({
      status: "authenticated",
      user: {
        id: "test-receiver",
        email: "receiver@example.test",
        role: "RECEIVER",
      },
    });

    expect(
      await screen.findByRole("heading", {
        name: "Access denied",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Donor dashboard",
      }),
    ).not.toBeInTheDocument();
  });

  it("waits while session verification is loading", () => {
    renderProtectedRoute({
      status: "loading",
      user: null,
    });

    expect(
      screen.getByRole("status"),
    ).toHaveTextContent(
      "Checking your session...",
    );

    expect(
      screen.queryByRole("heading", {
        name: "Donor dashboard",
      }),
    ).not.toBeInTheDocument();
  });

  it("denies access when session verification fails", () => {
    renderProtectedRoute({
      status: "error",
      user: null,
    });

    expect(
      screen.getByRole("alert"),
    ).toHaveTextContent(
      "Unable to verify your session",
    );

    expect(
      screen.queryByRole("heading", {
        name: "Donor dashboard",
      }),
    ).not.toBeInTheDocument();
  });
});
