import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { ReceiverDashboardPage } from "../../src/pages/receiver/ReceiverDashboardPage";
import { BrowseFoodPage } from "../../src/pages/receiver/BrowseFoodPage";
import { FoodDetailsPage } from "../../src/pages/receiver/FoodDetailsPage";
import { AuthContext } from "../../src/features/auth/context/auth-context";
import {
  browseListings,
  getCategories,
  getPublicListing,
  getReceiverDashboard,
} from "../../src/features/listings/services/listing.service";
import { getPersonalImpact } from "../../src/features/impact/services/impact.service";
import type { ListingSummary, PublicListing, ReceiverDashboard } from "../../src/features/listings/types/listing.types";
import { ApiError } from "../../src/services/api-error";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/listings/services/listing.service", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/listings/services/listing.service")>(),
  browseListings: vi.fn(),
  getCategories: vi.fn(),
  getPublicListing: vi.fn(),
  getReceiverDashboard: vi.fn(),
}));

vi.mock("../../src/features/impact/services/impact.service", () => ({
  getPersonalImpact: vi.fn(),
}));

vi.mock("../../src/features/images/ListingGallery", () => ({
  ListingGallery: ({ coverOnly }: { coverOnly?: boolean }) => (
    <div>{coverOnly ? "Cover photograph" : "Listing photographs"}</div>
  ),
}));

const userId = "receiver-discovery-test-user";
const listingId = "2b74601a-badc-439b-b7c3-9bd2ac473df4";
const category = { id: "b594db95-eed9-4b8c-9faa-ee5758198b69", name: "Prepared meals", slug: "prepared-meals" };
const clients: QueryClient[] = [];
const afterMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

function listing(overrides: Partial<ListingSummary> = {}): ListingSummary {
  return {
    id: listingId,
    title: "Vegetable rice lunch packs",
    donorName: "Community kitchen",
    category: category.name,
    categoryId: category.id,
    dietaryType: "VEGETARIAN",
    availableQuantity: 16,
    publicLocation: "Colombo",
    pickupDeadline: afterMinutes(90),
    availabilityStatus: "AVAILABLE",
    ...overrides,
  };
}

function dashboard(populated = false): ReceiverDashboard {
  return {
    summary: populated
      ? { availableListings: 2, activeReservations: 2, collectedPortions: 7, completedCollections: 3 }
      : { availableListings: 0, activeReservations: 0, collectedPortions: 0, completedCollections: 0 },
    recommendedListings: populated ? [listing()] : [],
    upcomingClaims: populated ? [
      {
        id: "later-claim", quantity: 2, status: "RESERVED", reservedAt: afterMinutes(-15),
        listing: { id: "later", title: "Bakery assortment", publicLocation: "Colombo", pickupDeadline: afterMinutes(120) },
      },
      {
        id: "early-claim", quantity: 5, status: "RESERVED", reservedAt: afterMinutes(-10),
        listing: { id: "early", title: "Fresh lunch", publicLocation: "Negombo", pickupDeadline: afterMinutes(30) },
      },
    ] : [],
  };
}

function detail(overrides: Partial<PublicListing> = {}): PublicListing {
  return {
    id: listingId,
    title: "Vegetable rice lunch packs",
    description: "Freshly prepared food",
    dietaryType: "VEGETARIAN",
    allergenInformation: "Contains soy.",
    storageInformation: "Donor-provided storage information.",
    handlingInstructions: "Donor-provided handling information.",
    availableQuantity: 16,
    preparedAt: null,
    packagedAt: null,
    publicLocation: "Colombo",
    pickupDeadline: afterMinutes(90),
    status: "ACTIVE",
    createdAt: afterMinutes(-15),
    category,
    donor: { profile: { displayName: "Donor fixture", organizationName: "Community kitchen" } },
    ...overrides,
  };
}

function paginated(data: ListingSummary[]) {
  return { success: true as const, data, meta: { page: 1, limit: 12, total: data.length, totalPages: data.length ? 1 : 0 } };
}

function renderPage(page: "dashboard" | "browse" | "detail") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const path = page === "detail" ? `/receiver/browse/${listingId}` : `/receiver/${page}`;
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={createAuthContextValue({
        status: "authenticated",
        user: { id: userId, email: "fixture@example.test", role: "RECEIVER" },
      })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/receiver/dashboard" element={<ReceiverDashboardPage />} />
            <Route path="/receiver/browse" element={<BrowseFoodPage />} />
            <Route path="/receiver/browse/:id" element={<FoodDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.mocked(getReceiverDashboard).mockResolvedValue(dashboard());
  vi.mocked(getCategories).mockResolvedValue([category]);
  vi.mocked(browseListings).mockResolvedValue(paginated([listing()]));
  vi.mocked(getPublicListing).mockResolvedValue(detail());
  vi.mocked(getPersonalImpact).mockResolvedValue({
    role: "RECEIVER",
    lifetime: { portions: 7, completedCollections: 3 },
    currentMonth: { portions: 4, completedCollections: 2, startsAt: "2026-12-01T00:00:00Z" },
    totalActivity: 2,
    activityType: "RESERVATIONS_MADE",
    generatedAt: "2026-12-23T00:00:00Z",
  });
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

describe("Premium receiver discovery", () => {
  it("UI-R001 renders actual empty dashboard states and a browse action", async () => {
    renderPage("dashboard");
    expect(await screen.findByRole("heading", { name: "Receiver dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No upcoming pickups" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No available food yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse food" })).toHaveAttribute("href", "/receiver/browse");
    expect(within(screen.getByRole("region", { name: "Receiver statistics" })).getAllByText("0", { exact: true })).toHaveLength(4);
  });

  it("UI-R002 displays authoritative receiver totals", async () => {
    vi.mocked(getReceiverDashboard).mockResolvedValue(dashboard(true));
    renderPage("dashboard");
    const overview = within(await screen.findByRole("region", { name: "Receiver statistics" }));
    for (const [label, value] of [
      ["Available listings", "2"], ["Active reservations", "2"],
      ["Collected portions", "7"], ["Completed collections", "3"],
    ] as const) {
      expect(overview.getByText(label).parentElement).toHaveTextContent(value);
    }
  });

  it("UI-R003 sorts upcoming pickups by deadline and links to the correct claims", async () => {
    vi.mocked(getReceiverDashboard).mockResolvedValue(dashboard(true));
    renderPage("dashboard");
    const pickups = within(await screen.findByRole("region", { name: "Upcoming pickups" }));
    const links = pickups.getAllByRole("link", { name: /View reservation:/ });
    expect(links[0]).toHaveAttribute("href", "/receiver/claims/early-claim");
    expect(links[1]).toHaveAttribute("href", "/receiver/claims/later-claim");
    expect(pickups.getByText("Due within an hour")).toBeInTheDocument();
    expect(pickups.getByText("5 reserved portions")).toBeInTheDocument();
  });

  it("UI-R004 recovers from dashboard errors through the existing query", async () => {
    vi.mocked(getReceiverDashboard).mockRejectedValueOnce(new ApiError({
      kind: "network", code: "NETWORK_ERROR", message: "Unable to connect.",
    }));
    renderPage("dashboard");
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to connect.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Receiver dashboard" })).toBeInTheDocument();
  });

  it("UI-R005 presents public listing data and the existing food detail route", async () => {
    const item = {...listing(), pickupAddress: "PRIVATE ADDRESS", pickupInstructions: "PRIVATE INSTRUCTIONS"};
    vi.mocked(browseListings).mockResolvedValue(paginated([item]));
    renderPage("browse");
    const card = within(await screen.findByRole("article", { name: item.title }));
    expect(card.getByText("Cover photograph")).toBeInTheDocument();
    expect(card.getByText("16", { exact: true })).toBeInTheDocument();
    expect(card.getByText("Colombo", { exact: true })).toBeInTheDocument();
    expect(card.getByRole("link", { name: "View food details" })).toHaveAttribute("href", `/receiver/browse/${listingId}`);
    expect(screen.queryByText(/PRIVATE ADDRESS|PRIVATE INSTRUCTIONS/)).toBeNull();
  });

  it("UI-R006 submits trimmed keyword and location through the existing discovery service", async () => {
    renderPage("browse");
    await screen.findByRole("article");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search food" }), "  rice  ");
    await userEvent.type(screen.getByRole("searchbox", { name: "Pickup location" }), " Colombo ");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(browseListings).toHaveBeenLastCalledWith(
      { page: 1, limit: 12, sort: "newest", search: "rice", location: "Colombo" }, expect.anything(),
    ));
    expect(await screen.findByText("Food: rice")).toBeInTheDocument();
  });

  it("UI-R007 supports category, dietary and sort changes and resets all filters", async () => {
    renderPage("browse");
    await screen.findByRole("article");
    await userEvent.selectOptions(screen.getByLabelText("Food category"), category.id);
    await userEvent.selectOptions(screen.getByLabelText("Dietary preference"), "VEGAN");
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "deadline");
    await waitFor(() => expect(browseListings).toHaveBeenLastCalledWith(
      { page: 1, limit: 12, sort: "deadline", categoryId: category.id, dietaryType: "VEGAN" }, expect.anything(),
    ));
    await userEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByLabelText("Food category")).toHaveValue("");
    expect(screen.getByLabelText("Dietary preference")).toHaveValue("");
    expect(screen.getByLabelText("Sort by")).toHaveValue("newest");
    expect(screen.getByRole("button", { name: "Clear all filters" })).toBeDisabled();
  });

  it("UI-R008 exposes an actionable no-results state after search", async () => {
    vi.mocked(browseListings).mockImplementation(async (params) => paginated(params?.search ? [] : [listing()]));
    renderPage("browse");
    await screen.findByRole("article");
    await userEvent.type(screen.getByRole("searchbox", { name: "Search food" }), "not present");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByRole("heading", { name: "No food listings found" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show all available food" }));
    expect(await screen.findByRole("article", { name: "Vegetable rice lunch packs" })).toBeInTheDocument();
  });

  it("UI-R009 retains donor food safety details, pickup privacy and explicit acknowledgement", async () => {
    renderPage("detail");
    expect(await screen.findByRole("heading", { name: "Vegetable rice lunch packs" })).toBeInTheDocument();
    expect(screen.getByText("Contains soy.")).toBeInTheDocument();
    expect(screen.getByText("Donor-provided storage information.")).toBeInTheDocument();
    expect(screen.getByText("Colombo", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Private pickup information is not displayed during food discovery.")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Confirm reservation - 1 portion" });
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /I have reviewed the food description/i }));
    expect(submit).toBeEnabled();
  });

  it("UI-R010 does not allow reservation after the pickup deadline", async () => {
    vi.mocked(getPublicListing).mockResolvedValue(detail({ pickupDeadline: afterMinutes(-1) }));
    renderPage("detail");
    expect(await screen.findByText("Currently unavailable")).toBeInTheDocument();
    expect(screen.getByText("This food cannot currently be reserved.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Confirm reservation/ })).toBeNull();
  });
});
