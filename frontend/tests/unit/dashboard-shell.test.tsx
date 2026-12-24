import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { DashboardLayout } from "../../src/layouts/DashboardLayout";
import { AuthContext } from "../../src/features/auth/context/auth-context";
import type { AuthState, UserRole } from "../../src/features/auth/types/auth.types";
import { getUnreadCount } from "../../src/features/notifications/services/notification.service";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/notifications/services/notification.service", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../src/features/notifications/services/notification.service")
  >();
  return { ...actual, getUnreadCount: vi.fn() };
});

const clients: QueryClient[] = [];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getUnreadCount).mockResolvedValue({ unreadCount: 0 });
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

function renderShell(role: UserRole, path: string, state?: AuthState) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
    },
  });
  clients.push(client);

  const router = createMemoryRouter([
    {
      element: <DashboardLayout />,
      children: [{ path: "*", element: <h1>Workspace content</h1> }],
    },
  ], { initialEntries: [path] });

  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={createAuthContextValue(state ?? {
        status: "authenticated",
        user: { id: `test-${role}`, email: "fixture@example.test", role },
      })}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

function desktopNav() {
  return within(screen.getByRole("navigation", { name: "Desktop navigation" }));
}

function mobileNav() {
  return within(screen.getByRole("navigation", { name: "Mobile navigation" }));
}

describe("Premium workspace shell", () => {
  it("UI-S001 presents donor-only primary destinations", () => {
    renderShell("DONOR", "/donor/dashboard");

    for (const navigation of [desktopNav(), mobileNav()]) {
      expect(navigation.getByRole("link", { name: "Post food" }))
        .toHaveAttribute("href", "/donor/listings/create");
      expect(navigation.getByRole("link", { name: "My listings" }))
        .toHaveAttribute("href", "/donor/listings");
      expect(navigation.getByRole("link", { name: "Reservations" }))
        .toHaveAttribute("href", "/donor/claims");
      expect(navigation.queryByRole("link", { name: "Browse food" })).toBeNull();
    }
  });

  it("UI-S002 presents receiver-only primary destinations", () => {
    renderShell("RECEIVER", "/receiver/dashboard");

    for (const navigation of [desktopNav(), mobileNav()]) {
      expect(navigation.getByRole("link", { name: "Browse food" }))
        .toHaveAttribute("href", "/receiver/browse");
      expect(navigation.getByRole("link", { name: "Reservations" }))
        .toHaveAttribute("href", "/receiver/claims");
      expect(navigation.queryByRole("link", { name: "Post food" })).toBeNull();
      expect(navigation.queryByRole("link", { name: "My listings" })).toBeNull();
    }
  });

  it("UI-S003 treats the create route as a separate destination", () => {
    renderShell("DONOR", "/donor/listings/create");

    for (const navigation of [desktopNav(), mobileNav()]) {
      expect(navigation.getByRole("link", { name: "Post food" }))
        .toHaveAttribute("aria-current", "page");
      expect(navigation.getByRole("link", { name: "My listings" }))
        .not.toHaveAttribute("aria-current");
    }
  });

  it("UI-S004 keeps listing detail and edit routes in the listing section", () => {
    renderShell("DONOR", "/donor/listings/example/edit");

    for (const navigation of [desktopNav(), mobileNav()]) {
      expect(navigation.getByRole("link", { name: "My listings" }))
        .toHaveAttribute("aria-current", "page");
      expect(navigation.getByRole("link", { name: "Post food" }))
        .not.toHaveAttribute("aria-current");
    }
  });

  it("UI-S005 highlights the parent receiver section for reservation details", () => {
    renderShell("RECEIVER", "/receiver/claims/example");

    for (const navigation of [desktopNav(), mobileNav()]) {
      expect(navigation.getByRole("link", { name: "Reservations" }))
        .toHaveAttribute("aria-current", "page");
      expect(navigation.getByRole("link", { name: "Browse food" }))
        .not.toHaveAttribute("aria-current");
    }
  });

  it("UI-S006 links the authenticated brand directly to the user's home", () => {
    renderShell("RECEIVER", "/profile");

    for (const brand of screen.getAllByRole("link", { name: "FoodLoop home" })) {
      expect(brand).toHaveAttribute("href", "/receiver/dashboard");
    }
    expect(screen.getByRole("link", { name: "Profile" }))
      .toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("UI-S007 exposes the exact unread count accessibly while capping the badge", async () => {
    vi.mocked(getUnreadCount).mockResolvedValue({ unreadCount: 125 });
    renderShell("DONOR", "/notifications");

    const link = screen.getByRole("link", { name: "Notifications" });

    expect(link).toHaveAttribute("href", "/notifications");
    expect(link).toHaveAttribute("aria-current", "page");
    expect(await within(link).findByText("99+")).toBeInTheDocument();
    expect(link).toHaveAccessibleDescription("125 unread notifications");
  });

  it("UI-S008 describes a successful zero count without a visual badge", async () => {
    renderShell("RECEIVER", "/receiver/dashboard");

    const link = screen.getByRole("link", { name: "Notifications" });

    await waitFor(() => expect(link).toHaveAccessibleDescription("No unread notifications"));
    expect(within(link).queryByText("0")).toBeNull();
  });

  it("UI-S009 keeps notifications reachable when the unread service fails", async () => {
    vi.mocked(getUnreadCount).mockRejectedValue(new Error("Network error"));
    renderShell("RECEIVER", "/receiver/dashboard");

    const link = screen.getByRole("link", { name: "Notifications" });

    await waitFor(() => expect(link).toHaveAccessibleDescription("Unread count unavailable"));
    expect(link).toHaveAttribute("href", "/notifications");
    expect(within(link).queryByText("0")).toBeNull();
  });

  it("UI-S010 never renders private navigation for guests", () => {
    renderShell("DONOR", "/donor/dashboard", { status: "unauthenticated", user: null });

    expect(screen.queryByRole("navigation", { name: "Desktop navigation" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Notifications" })).toBeNull();
    expect(getUnreadCount).not.toHaveBeenCalled();
  });
});
