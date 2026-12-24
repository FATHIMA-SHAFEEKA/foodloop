import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

import { DonorDashboardPage } from "../../src/pages/donor/DonorDashboardPage";
import { AuthContext } from "../../src/features/auth/context/auth-context";
import { listingKeys } from "../../src/features/listings/hooks/useListings";
import { getDonorDashboard } from "../../src/features/listings/services/listing.service";
import type { DonorDashboard } from "../../src/features/listings/types/listing.types";
import { getPersonalImpact } from "../../src/features/impact/services/impact.service";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/listings/services/listing.service", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/listings/services/listing.service")>(),
  getDonorDashboard: vi.fn(),
}));

vi.mock("../../src/features/impact/services/impact.service", () => ({
  getPersonalImpact: vi.fn(),
}));

const userId = "dashboard-donor";
const clients: QueryClient[] = [];

function emptyDashboard(): DonorDashboard {
  return {
    summary: {
      activeListings: 0,
      availablePortions: 0,
      reservedPortions: 0,
      collectedPortions: 0,
      completedCollections: 0,
    },
    recentListings: [],
    upcomingClaims: [],
  };
}

function populatedDashboard(): DonorDashboard {
  const now = Date.now();
  const early = new Date(now + 30 * 60_000).toISOString();
  const later = new Date(now + 120 * 60_000).toISOString();

  return {
    summary: {
      activeListings: 2,
      availablePortions: 15,
      reservedPortions: 8,
      collectedPortions: 7,
      completedCollections: 3,
    },
    recentListings: [{
      id: "listing-early",
      title: "Vegetable rice lunch packs",
      totalQuantity: 20,
      availableQuantity: 9,
      reservedQuantity: 5,
      collectedQuantity: 6,
      unavailableQuantity: 0,
      status: "ACTIVE",
      pickupDeadline: early,
      createdAt: new Date(now - 60_000).toISOString(),
    }, {
      id: "listing-later",
      title: "Bakery assortment",
      totalQuantity: 10,
      availableQuantity: 6,
      reservedQuantity: 3,
      collectedQuantity: 1,
      unavailableQuantity: 0,
      status: "ACTIVE",
      pickupDeadline: later,
      createdAt: new Date(now - 120_000).toISOString(),
    }, {
      id: "listing-cancelled",
      title: "Cancelled food listing",
      totalQuantity: 4,
      availableQuantity: 0,
      reservedQuantity: 0,
      collectedQuantity: 0,
      unavailableQuantity: 4,
      status: "CANCELLED",
      pickupDeadline: later,
      createdAt: new Date(now - 180_000).toISOString(),
    }],
    upcomingClaims: [
      {
        id: "late-claim",
        quantity: 3,
        status: "RESERVED",
        listing: { id: "listing-later", title: "Bakery assortment", pickupDeadline: later },
        receiver: { profile: null },
      },
      {
        id: "early-claim",
        quantity: 5,
        status: "RESERVED",
        listing: { id: "listing-early", title: "Vegetable rice lunch packs", pickupDeadline: early },
        receiver: { profile: { displayName: "Receiver fixture", organizationName: "Community kitchen" } },
      },
    ],
  };
}

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={createAuthContextValue({
        status: "authenticated",
        user: { id: userId, email: "fixture@example.test", role: "DONOR" },
      })}>
        <MemoryRouter>
          <DonorDashboardPage />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getDonorDashboard).mockResolvedValue(emptyDashboard());
  vi.mocked(getPersonalImpact).mockResolvedValue({
    role: "DONOR",
    lifetime: { portions: 7, completedCollections: 3 },
    currentMonth: { portions: 4, completedCollections: 2, startsAt: "2026-12-01T00:00:00Z" },
    totalActivity: 2,
    activityType: "LISTINGS_PUBLISHED",
    generatedAt: "2026-12-23T00:00:00Z",
  });
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

describe("Premium donor dashboard", () => {
  it("UI-D001 provides an accessible loading state", () => {
    vi.mocked(getDonorDashboard).mockImplementation(() => new Promise(() => {}));
    renderDashboard();

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading dashboard...")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your contribution matters." })).toBeNull();
  });

  it("UI-D002 gives a new donor actionable empty states", async () => {
    renderDashboard();

    expect(await screen.findByRole("heading", { name: "Your contribution matters." })).toBeInTheDocument();
    expect(screen.getByText("No upcoming pickups")).toBeInTheDocument();
    expect(screen.getByText("Start your first donation")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Publish food" })).toHaveAttribute("href", "/donor/listings/create");
    expect(screen.getByRole("link", { name: "Publish your first listing" })).toHaveAttribute("href", "/donor/listings/create");
    const overview = within(screen.getByRole("region", { name: "Donation statistics" }));
    expect(overview.getAllByText("0", { exact: true })).toHaveLength(5);
  });

  it("UI-D003 renders real operational counts and completed collections", async () => {
    vi.mocked(getDonorDashboard).mockResolvedValue(populatedDashboard());
    renderDashboard();
    const overview = within(await screen.findByRole("region", { name: "Donation statistics" }));

    for (const [label, value] of [
      ["Active listings", "2"],
      ["Available portions", "15"],
      ["Reserved portions", "8"],
      ["Collected portions", "7"],
    ] as const) {
      expect(overview.getByText(label).parentElement).toHaveTextContent(value);
    }
    expect(overview.getByText(/completed collections/i)).toHaveTextContent("3 completed collections");
  });

  it("UI-D004 sorts nearest pickups first and links to the actual reservations", async () => {
    vi.mocked(getDonorDashboard).mockResolvedValue(populatedDashboard());
    renderDashboard();
    const pickups = within(await screen.findByRole("region", { name: "Upcoming pickups" }));
    const links = pickups.getAllByRole("link", { name: /Manage pickup:/ });
    expect(links[0]).toHaveAttribute("href", "/donor/claims/early-claim");
    expect(links[1]).toHaveAttribute("href", "/donor/claims/late-claim");
    expect(pickups.getByText("Due within an hour")).toBeInTheDocument();
    expect(pickups.getByText("Community kitchen · 5 reserved portions")).toBeInTheDocument();
    expect(pickups.getByRole("link", { name: "View all reservations" })).toHaveAttribute("href", "/donor/claims");
  });

  it("UI-D005 safely handles a missing receiver profile", async () => {
    vi.mocked(getDonorDashboard).mockResolvedValue(populatedDashboard());
    renderDashboard();
    expect(await screen.findByText("Receiver · 3 reserved portions")).toBeInTheDocument();
  });

  it("UI-D006 preserves the four inventory quantities, status and listing route", async () => {
    vi.mocked(getDonorDashboard).mockResolvedValue(populatedDashboard());
    renderDashboard();
    const listing = within(await screen.findByRole("article", { name: "Vegetable rice lunch packs" }));

    for (const [label, value] of [
      ["Available", "9"], ["Reserved", "5"], ["Collected", "6"], ["Unavailable", "0"],
    ] as const) {
      expect(listing.getByText(label).parentElement).toHaveTextContent(value);
    }
    expect(listing.getByText("20 total portions")).toBeInTheDocument();
    expect(listing.getByText("Active", { exact: true })).toBeInTheDocument();
    expect(listing.getByRole("link", { name: "View listing: Vegetable rice lunch packs" }))
      .toHaveAttribute("href", "/donor/listings/listing-early");
    const cancelled = within(screen.getByRole("article", { name: "Cancelled food listing" }));
    expect(cancelled.getByText("Unavailable").parentElement).toHaveTextContent("4");
    expect(cancelled.getByText("Cancelled", { exact: true })).toBeInTheDocument();
  });

  it("UI-D007 explicitly marks an elapsed deadline", async () => {
    const dashboard = populatedDashboard();
    dashboard.upcomingClaims[1]!.listing.pickupDeadline = new Date(Date.now() - 1000).toISOString();
    vi.mocked(getDonorDashboard).mockResolvedValue(dashboard);
    renderDashboard();
    expect(await screen.findByText("Deadline passed")).toBeInTheDocument();
  });

  it("UI-D008 allows recovery from a dashboard request failure", async () => {
    vi.mocked(getDonorDashboard).mockRejectedValueOnce(new Error("Network error"));
    renderDashboard();
    expect(await screen.findByRole("heading", { name: "Unable to load your dashboard" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Your contribution matters." })).toBeInTheDocument();
  });

  it("UI-D009 displays confirmed impact from the separate account-scoped query", async () => {
    renderDashboard();
    const impact = within(await screen.findByRole("region", { name: "Your food impact" }));
    expect((await impact.findByText("Portions redistributed")).parentElement).toHaveTextContent("7");
    expect(impact.getByText("Completed collections").parentElement).toHaveTextContent("3");
    expect(impact.getByText("Portions this month").parentElement).toHaveTextContent("4");
  });

  it("UI-D010 leaves dashboard operations available if impact cannot load", async () => {
    vi.mocked(getPersonalImpact).mockRejectedValue(new Error("Network error"));
    renderDashboard();
    expect(await screen.findByText("Your impact statistics could not be loaded.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Publish food" })).toBeInTheDocument();
  });

  it("UI-D011 preserves the last dashboard with an explicit stale-data warning", async () => {
    vi.mocked(getDonorDashboard).mockResolvedValue(populatedDashboard());
    const client = renderDashboard();
    expect(await screen.findByRole("heading", { name: "Your contribution matters." })).toBeInTheDocument();

    vi.mocked(getDonorDashboard).mockRejectedValueOnce(new Error("Network error"));
    await act(async () => {
      await client.invalidateQueries({ queryKey: listingKeys.donorDashboard(userId) });
    });

    expect(await screen.findByText(/couldn't refresh your dashboard/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Upcoming pickups" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText(/couldn't refresh your dashboard/i)).toBeNull());
    expect(getDonorDashboard).toHaveBeenCalledTimes(3);
  });
});
