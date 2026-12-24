import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { DonorWorkflowHeader } from "../../src/features/listings/components/DonorWorkflowHeader";
import { DonorListingCard } from "../../src/features/listings/components/DonorListingCard";
import { ListingInventory } from "../../src/features/listings/components/ListingInventory";
import { ListingForm } from "../../src/features/listings/components/ListingForm";
import { DonorListingsPage } from "../../src/pages/donor/DonorListingsPage";
import { AuthContext } from "../../src/features/auth/context/auth-context";
import { getOwnedListings } from "../../src/features/listings/services/listing.service";
import type { OwnedListing } from "../../src/features/listings/types/listing.types";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/listings/services/listing.service", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/listings/services/listing.service")>(),
  getOwnedListings: vi.fn(),
}));

const category = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Prepared meals",
  slug: "prepared-meals",
};

function fixture(overrides: Partial<OwnedListing> = {}): OwnedListing {
  const now = new Date().toISOString();
  return {
    id: "11111111-1111-4111-8111-111111111111",
    donorId: "33333333-3333-4333-8333-333333333333",
    categoryId: category.id,
    category,
    donor: { profile: { displayName: "Test donor", organizationName: null } },
    title: "Vegetable rice lunch packs",
    description: "Prepared meals",
    dietaryType: "VEGETARIAN",
    allergenInformation: "Contains soy",
    storageInformation: "Fixture storage information",
    handlingInstructions: "Fixture handling information",
    totalQuantity: 40,
    availableQuantity: 22,
    reservedQuantity: 10,
    collectedQuantity: 8,
    unavailableQuantity: 0,
    preparedAt: null,
    packagedAt: null,
    pickupDeadline: new Date(Date.now() + 3600_000).toISOString(),
    publicLocation: "Colombo",
    pickupAddress: "Private fixture address",
    pickupInstructions: "Private fixture instructions",
    latitude: null,
    longitude: null,
    status: "ACTIVE",
    createdAt: now,
    updatedAt: now,
    cancelledAt: null,
    expiredAt: null,
    completedAt: null,
    ...overrides,
  };
}

function card(overrides: Partial<OwnedListing> = {}) {
  render(<MemoryRouter><DonorListingCard listing={fixture(overrides)} /></MemoryRouter>);
  return within(screen.getByRole("article", { name: "Vegetable rice lunch packs" }));
}

const clients: QueryClient[] = [];

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

describe("Premium donor listing and collection workflows", () => {
  it("UI-W001 provides a real back route and a single page heading", () => {
    render(<MemoryRouter>
      <DonorWorkflowHeader title="Publish surplus food" back={{ to: "/donor/listings", label: "Back to listings" }} />
    </MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Publish surplus food" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to listings" })).toHaveAttribute("href", "/donor/listings");
  });

  it("UI-W002 exposes all server inventory quantities in text", () => {
    const article = card();
    const inventory = within(article.getByRole("region", { name: "Inventory breakdown" }));
    expect(inventory.getByText("40", { exact: true })).toBeInTheDocument();
    for (const [label, quantity] of [
      ["Available", "22"], ["Reserved", "10"], ["Collected", "8"], ["Unavailable", "0"],
    ] as const) {
      expect(inventory.getByText(label).parentElement).toHaveTextContent(quantity);
    }
  });

  it("UI-W003 links active listings to their own details and edit routes", () => {
    const article = card();
    expect(article.getByRole("link", { name: "View details" })).toHaveAttribute("href", "/donor/listings/11111111-1111-4111-8111-111111111111");
    expect(article.getByRole("link", { name: "Edit listing" })).toHaveAttribute("href", "/donor/listings/11111111-1111-4111-8111-111111111111/edit");
  });

  it("UI-W004 does not offer editing for terminal listings", () => {
    const article = card({ status: "CANCELLED", availableQuantity: 0, reservedQuantity: 0, unavailableQuantity: 32 });
    expect(article.getByText("Cancelled", { exact: true })).toBeInTheDocument();
    expect(article.queryByRole("link", { name: "Edit listing" })).toBeNull();
    expect(article.getByRole("link", { name: "View details" })).toBeInTheDocument();
  });

  it("UI-W005 does not offer editing after a pickup deadline", () => {
    const article = card({ pickupDeadline: new Date(Date.now() - 60_000).toISOString() });
    expect(article.queryByRole("link", { name: "Edit listing" })).toBeNull();
  });

  it("UI-W006 keeps exact private pickup fields off listing summaries", () => {
    const article = card();
    expect(article.getByText("Colombo", { exact: true })).toBeInTheDocument();
    expect(article.queryByText("Private fixture address")).toBeNull();
    expect(article.queryByText("Private fixture instructions")).toBeNull();
  });

  it("UI-W007 keeps an explicit zero inventory without invented segments", () => {
    const { container } = render(<ListingInventory variant="visual" listing={{
      totalQuantity: 0, availableQuantity: 0, reservedQuantity: 0, collectedQuantity: 0, unavailableQuantity: 0,
    }} />);
    expect(screen.getAllByText("0", { exact: true })).toHaveLength(5);
    expect(container.querySelector(".donor-workflow-inventory-bar")?.children).toHaveLength(0);
  });

  it("UI-W008 associates a quantity validation message with the field", async () => {
    const submit = vi.fn();
    const { container } = render(<ListingForm categories={[category]} onSubmit={submit} />);
    const form = container.querySelector("form")!;
    const quantity = container.querySelector<HTMLInputElement>('[name="totalQuantity"]')!;
    fireEvent.submit(form);
    const error = await screen.findByRole("alert");
    expect(quantity).toHaveAttribute("aria-invalid", "true");
    expect(quantity).toHaveAttribute("aria-describedby", error.id);
    expect(error).toHaveTextContent(/whole number/i);
    expect(submit).not.toHaveBeenCalled();
  });

  it("UI-W009 retains the quantity-only edit restriction", () => {
    const { container } = render(<ListingForm categories={[category]} listing={fixture()} onSubmit={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Quantity-only editing" })).toBeInTheDocument();
    expect(container.querySelector('[name="title"]')).toBeNull();
    expect(container.querySelector('[name="pickupAddress"]')).toBeNull();
    expect(container.querySelector('[name="totalQuantity"]')).toHaveAttribute("min", "18");
  });

  it("UI-W010 clears an empty status filter through a real query", async () => {
    const listing = fixture();
    vi.mocked(getOwnedListings).mockImplementation(async (params) => ({
      success: true as const,
      data: params?.status ? [] : [listing],
      meta: { page: 1, limit: 10, total: params?.status ? 0 : 1, totalPages: params?.status ? 0 : 1 },
    }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    clients.push(client);
    render(<QueryClientProvider client={client}>
      <AuthContext.Provider value={createAuthContextValue({
        status: "authenticated",
        user: { id: listing.donorId, email: "fixture@example.test", role: "DONOR" },
      })}>
        <MemoryRouter><DonorListingsPage /></MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>);
    expect(await screen.findByRole("article", { name: listing.title })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Listing status"), { target: { value: "CANCELLED" } });
    const clear = await screen.findByRole("button", { name: "Clear status filter" });
    fireEvent.click(clear);
    expect(await screen.findByRole("article", { name: listing.title })).toBeInTheDocument();
    expect(screen.getByLabelText("Listing status")).toHaveValue("");
    expect(screen.queryByText("No listings found")).toBeNull();
  });
});
