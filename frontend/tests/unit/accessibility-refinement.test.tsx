import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { PublicLayout } from "../../src/layouts/PublicLayout";
import { getRouteTitle } from "../../src/components/accessibility/route-accessibility";
import { getFocusScrollDelta } from "../../src/components/accessibility/workspace-focus";

const originalTitle = document.title;

afterEach(() => {
  cleanup();
  document.title = originalTitle;
});

function renderPublic(path = "/") {
  const router = createMemoryRouter([
    {
      element: <PublicLayout />,
      children: [
        { path: "/", element: <h1>Home</h1> },
        { path: "/login", element: <><h1>Sign in</h1><button type="button">Test control</button></> },
        { path: "/register", element: <h1>Registration</h1> },
        { path: "/reset-password", element: <h1>Reset password</h1> },
      ],
    },
  ], { initialEntries: [path] });

  render(<RouterProvider router={router} />);
  return router;
}

describe("Final route and keyboard accessibility", () => {
  it("UI-QA001 maps routes to meaningful titles without exposing record identifiers", () => {
    expect(getRouteTitle("/")).toBe("FoodLoop — Surplus Food Redistribution");
    expect(getRouteTitle("/login")).toBe("Sign in | FoodLoop");
    expect(getRouteTitle("/donor/listings/create")).toBe("Publish surplus food | FoodLoop");
    expect(getRouteTitle("/donor/listings/record-fixture")).toBe("Listing details | FoodLoop");
    expect(getRouteTitle("/donor/listings/record-fixture/edit")).toBe("Edit listing | FoodLoop");
    expect(getRouteTitle("/receiver/browse/record-fixture")).toBe("Food details | FoodLoop");
    expect(getRouteTitle("/receiver/dashboard")).toBe("Receiver dashboard | FoodLoop");
    expect(getRouteTitle("/profile")).toBe("My profile | FoodLoop");
    expect(getRouteTitle("/notifications")).toBe("Notifications | FoodLoop");
    expect(getRouteTitle("/reset-password")).toBe("Reset password | FoodLoop");
    expect(getRouteTitle("/unknown")).toBe("Page not found | FoodLoop");
  });

  it("UI-QA002 keeps a direct document load at the beginning of keyboard navigation", async () => {
    renderPublic("/");
    expect(document.title).toBe("FoodLoop — Surplus Food Redistribution");
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveFocus();
  });

  it("UI-QA003 skips navigation without changing the current route or its fragment", async () => {
    const router = renderPublic("/reset-password?source=fixture#example");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
    expect(router.state.location.pathname).toBe("/reset-password");
    expect(router.state.location.search).toBe("?source=fixture");
    expect(router.state.location.hash).toBe("#example");
  });

  it("UI-QA004 moves focus and updates the title after client-side page navigation", async () => {
    renderPublic("/");
    await userEvent.click(screen.getByRole("link", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(document.title).toBe("Sign in | FoodLoop");
  });

  it("UI-QA005 leaves focus on the user's control when only search and hash change", async () => {
    const router = renderPublic("/login");
    const control = screen.getByRole("button", { name: "Test control" });
    control.focus();
    await act(async () => { await router.navigate("/login?source=fixture#details"); });
    expect(control).toHaveFocus();
    expect(document.title).toBe("Sign in | FoodLoop");
  });

  it("UI-QA006 restores main landmark focus on browser-style back navigation", async () => {
    const router = renderPublic("/");
    await userEvent.click(screen.getByRole("link", { name: "Get started" }));
    expect(document.title).toBe("Create your account | FoodLoop");
    await act(async () => { await router.navigate(-1); });
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(document.title).toBe("FoodLoop — Surplus Food Redistribution");
  });

  it("UI-QA007 scrolls only enough to reveal controls behind workspace chrome", () => {
    expect(getFocusScrollDelta(76, 760, { top: 55, bottom: 99, height: 44 })).toBe(-21);
    expect(getFocusScrollDelta(76, 760, { top: 738, bottom: 782, height: 44 })).toBe(22);
    expect(getFocusScrollDelta(76, 760, { top: 100, bottom: 144, height: 44 })).toBe(0);
  });

  it("UI-QA008 aligns oversized controls and ignores unavailable viewports", () => {
    expect(getFocusScrollDelta(76, 760, { top: 100, bottom: 900, height: 800 })).toBe(24);
    expect(getFocusScrollDelta(76, 760, { top: 0, bottom: 0, height: 0 })).toBe(0);
    expect(getFocusScrollDelta(90, 80, { top: 120, bottom: 164, height: 44 })).toBe(0);
  });
});
