import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { AuthContext } from "../../src/features/auth/context/auth-context";
import { MyReservationsPage } from "../../src/pages/receiver/MyReservationsPage";
import { ReservationDetailsPage } from "../../src/pages/receiver/ReservationDetailsPage";
import * as service from "../../src/features/claims/services/claim.service";
import type { ClaimDetails, ClaimSummary, ClaimHistoryResponse, PickupInformation } from "../../src/features/claims/types/claim.types";
import { ApiError } from "../../src/services/api-error";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/claims/services/claim.service", () => ({
  getOwnClaims: vi.fn(),
  getClaimDetails: vi.fn(),
  getPickupInformation: vi.fn(),
  createClaim: vi.fn(),
  cancelClaim: vi.fn(),
  confirmCollection: vi.fn(),
  verifyPickup: vi.fn(),
}));

const userId = "receiver-workflows-fixture";
const claimId = "2b74601a-badc-439b-b7c3-9bd2ac473df4";
const listingId = "b594db95-eed9-4b8c-9faa-ee5758198b69";
const receiptId = "b4df0a96-edef-432c-b0b0-104d98de820b";
const clients: QueryClient[] = [];
const minutes = (value: number) => new Date(Date.now() + value * 60_000).toISOString();

function summary(overrides: Partial<ClaimSummary> = {}): ClaimSummary {
  return {
    id: claimId, listingId, quantity: 8, status: "RESERVED",
    acknowledgedAt: minutes(-15), reservedAt: minutes(-15),
    cancelledAt: null, expiredAt: null, collectedAt: null,
    listing: {
      id: listingId, title: "Vegetable rice lunch packs", status: "ACTIVE",
      publicLocation: "Colombo", pickupDeadline: minutes(90),
      donor: { profile: { displayName: "Fixture donor", organizationName: "Community kitchen" } },
    },
    ...overrides,
  };
}

function detail(overrides: Partial<ClaimDetails> = {}): ClaimDetails {
  return {
    ...summary(), receiver: { profile: { displayName: "Receiver fixture", organizationName: null } },
    pickupVerification: null, collection: null,
    permissions: { canCancel: true, canViewPickup: true, canVerifyPickup: false },
    ...overrides,
  };
}

function pickup(overrides: Partial<PickupInformation> = {}): PickupInformation {
  return {
    claimId, listingId, title: "Vegetable rice lunch packs", quantity: 8,
    pickupAddress: "Private fixture address", pickupInstructions: "Private fixture instructions",
    latitude: null, longitude: null, pickupDeadline: minutes(90),
    pickupCode: "012345", codeExpiresAt: minutes(90),
    ...overrides,
  };
}

function history(data: ClaimSummary[], page = 1, total = data.length): ClaimHistoryResponse {
  return { success: true, data, meta: { page, limit: 12, total, totalPages: Math.ceil(total / 12) } };
}

function renderPage(page: "list" | "detail") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={createAuthContextValue({
        status: "authenticated", user: { id: userId, email: "fixture@example.test", role: "RECEIVER" },
      })}>
        <MemoryRouter initialEntries={[page === "list" ? "/receiver/claims" : `/receiver/claims/${claimId}`]}>
          <Routes>
            <Route path="/receiver/claims" element={<MyReservationsPage />} />
            <Route path="/receiver/claims/:id" element={<ReservationDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.mocked(service.getOwnClaims).mockResolvedValue(history([summary()]));
  vi.mocked(service.getClaimDetails).mockResolvedValue(detail());
  vi.mocked(service.getPickupInformation).mockResolvedValue(pickup());
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

describe("Premium receiver reservation workflows", () => {
  it("UI-R011 presents account history and links to the correct reservation without private data", async () => {
    renderPage("list");
    const card = within(await screen.findByRole("article", { name: "Vegetable rice lunch packs" }));
    expect(card.getByText("Community kitchen")).toBeInTheDocument();
    expect(card.getByText("8")).toBeInTheDocument();
    expect(card.getByText("Reserved")).toBeInTheDocument();
    expect(card.getByText("Colombo")).toBeInTheDocument();
    expect(card.getByRole("link", { name: "View reservation" })).toHaveAttribute("href", `/receiver/claims/${claimId}`);
    expect(screen.getByRole("status")).toHaveTextContent("1 reservation");
    expect(service.getPickupInformation).not.toHaveBeenCalled();
  });

  it("UI-R012 provides a real empty-state browse action", async () => {
    vi.mocked(service.getOwnClaims).mockResolvedValue(history([]));
    renderPage("list");
    expect(await screen.findByRole("heading", { name: "No reservations found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find available food" })).toHaveAttribute("href", "/receiver/browse");
  });

  it("UI-R013 applies status filters and restores all reservations", async () => {
    vi.mocked(service.getOwnClaims).mockImplementation(async (params) =>
      history(params?.status ? [] : [summary()]),
    );
    renderPage("list");
    await screen.findByRole("article");
    const group = within(screen.getByRole("group", { name: "Filter reservations by status" }));
    await userEvent.click(group.getByRole("button", { name: "Collected" }));
    expect(await screen.findByRole("heading", { name: "No reservations found" })).toBeInTheDocument();
    expect(group.getByRole("button", { name: "Collected" })).toHaveAttribute("aria-pressed", "true");
    expect(service.getOwnClaims).toHaveBeenLastCalledWith({ page: 1, limit: 12, status: "COLLECTED" }, expect.anything());
    await userEvent.click(screen.getByRole("button", { name: "Show all reservations" }));
    expect(await screen.findByRole("article")).toBeInTheDocument();
    expect(group.getByRole("button", { name: "All reservations" })).toHaveAttribute("aria-pressed", "true");
  });

  it("UI-R014 keeps server pagination and returns to page one when filtering", async () => {
    vi.mocked(service.getOwnClaims).mockImplementation(async (params) => history([summary()], params?.page ?? 1, 25));
    renderPage("list");
    await screen.findByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(service.getOwnClaims).toHaveBeenLastCalledWith({ page: 2, limit: 12 }, expect.anything()));
    expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reserved" }));
    await waitFor(() => expect(service.getOwnClaims).toHaveBeenLastCalledWith({ page: 1, limit: 12, status: "RESERVED" }, expect.anything()));
  });

  it("UI-R015 retrieves pickup details only after reveal and removes them on hide", async () => {
    renderPage("detail");
    await screen.findByRole("heading", { name: "Reservation details" });
    expect(service.getPickupInformation).not.toHaveBeenCalled();
    expect(screen.queryByText("Private fixture address")).not.toBeInTheDocument();
    const reveal = screen.getByRole("button", { name: "Show pickup information" });
    expect(reveal).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(reveal);
    expect(await screen.findByText("Private fixture address")).toBeInTheDocument();
    expect(screen.getByText("Private fixture instructions")).toBeInTheDocument();
    expect(screen.getByLabelText("Pickup code 0 1 2 3 4 5")).toBeInTheDocument();
    const hide = screen.getByRole("button", { name: "Hide pickup information" });
    expect(hide).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(hide);
    expect(screen.queryByText("Private fixture address")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Pickup code 0 1 2 3 4 5")).not.toBeInTheDocument();
  });

  it("UI-R016 respects denied pickup and cancellation permissions", async () => {
    vi.mocked(service.getClaimDetails).mockResolvedValue(detail({
      permissions: { canCancel: false, canViewPickup: false, canVerifyPickup: false },
    }));
    renderPage("detail");
    expect(await screen.findByText("Private pickup information is no longer available.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show pickup information" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel reservation" })).not.toBeInTheDocument();
    expect(service.getPickupInformation).not.toHaveBeenCalled();
  });

  it("UI-R017 withholds an expired pickup code and address", async () => {
    vi.mocked(service.getPickupInformation).mockResolvedValue(pickup({ codeExpiresAt: minutes(-1) }));
    renderPage("detail");
    await userEvent.click(await screen.findByRole("button", { name: "Show pickup information" }));
    expect(await screen.findByText("Pickup information is no longer available.")).toBeInTheDocument();
    expect(screen.queryByText("Private fixture address")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Pickup code 0 1 2 3 4 5")).not.toBeInTheDocument();
  });

  it("UI-R018 keeps cancellation confirmation reversible before submitting", async () => {
    renderPage("detail");
    await userEvent.click(await screen.findByRole("button", { name: "Cancel reservation" }));
    const decision = within(screen.getByRole("region", { name: "Cancel this reservation?" }));
    expect(decision.getByRole("button", { name: "Confirm cancellation" })).toBeEnabled();
    expect(decision.getByRole("heading", { name: "Cancel this reservation?" })).toHaveFocus();
    await userEvent.click(decision.getByRole("button", { name: "Keep reservation" }));
    expect(screen.getByRole("button", { name: "Cancel reservation" })).toHaveFocus();
    expect(screen.queryByRole("region", { name: "Cancel this reservation?" })).not.toBeInTheDocument();
    expect(service.cancelClaim).not.toHaveBeenCalled();
  });

  it("UI-R019 displays actual collected quantity and hides pickup actions after collection", async () => {
    const collectedAt = minutes(-2);
    vi.mocked(service.getClaimDetails).mockResolvedValue(detail({
      status: "COLLECTED", collectedAt, collection: { id: receiptId, quantity: 8, collectedAt },
      permissions: { canCancel: false, canViewPickup: false, canVerifyPickup: false },
    }));
    renderPage("detail");
    const receipt = within(await screen.findByRole("region", { name: "Collection receipt" }));
    expect(receipt.getByText("8")).toBeInTheDocument();
    expect(receipt.getByText("Portions collected")).toBeInTheDocument();
    expect(screen.getByText("Food collected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show pickup information" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel reservation" })).not.toBeInTheDocument();
  });

  it("UI-R020 displays expired status with a browse action and no private actions", async () => {
    vi.mocked(service.getClaimDetails).mockResolvedValue(detail({
      status: "EXPIRED", expiredAt: minutes(-1),
      permissions: { canCancel: false, canViewPickup: false, canVerifyPickup: false },
    }));
    renderPage("detail");
    expect(await screen.findByRole("heading", { name: "Pickup window expired" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse available food" })).toHaveAttribute("href", "/receiver/browse");
    expect(screen.queryByRole("button", { name: "Show pickup information" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel reservation" })).not.toBeInTheDocument();
    expect(service.getPickupInformation).not.toHaveBeenCalled();
  });

  it("UI-R021 recovers from a detail query failure without exposing pickup information", async () => {
    vi.mocked(service.getClaimDetails).mockRejectedValueOnce(new ApiError({
      kind: "network", code: "NETWORK_ERROR", message: "Unable to connect.",
    }));
    renderPage("detail");
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to connect.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Reservation details" })).toBeInTheDocument();
    expect(service.getPickupInformation).not.toHaveBeenCalled();
  });
});
