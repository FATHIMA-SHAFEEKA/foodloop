import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

import { AuthContext } from "../../src/features/auth/context/auth-context";
import type { AuthUser } from "../../src/features/auth/types/auth.types";
import type { UserProfile } from "../../src/features/auth/types/auth-api.types";
import * as authService from "../../src/features/auth/services/auth.service";
import * as securityService from "../../src/features/auth/services/account-security.service";
import * as notificationService from "../../src/features/notifications/services/notification.service";
import type { Notification } from "../../src/features/notifications/schemas/notification.schemas";
import { ProfilePage } from "../../src/pages/shared/ProfilePage";
import { NotificationsPage } from "../../src/pages/shared/NotificationsPage";
import { AccountSecurityPage } from "../../src/pages/public/AccountSecurityPage";
import { createAuthContextValue } from "../helpers/auth-context";

vi.mock("../../src/features/auth/services/auth.service", () => ({
  getOwnProfile: vi.fn(), updateOwnProfile: vi.fn(), getCurrentAccount: vi.fn(),
}));
vi.mock("../../src/features/auth/services/account-security.service", () => ({
  requestPasswordRecovery: vi.fn(), resetPassword: vi.fn(), verifyEmail: vi.fn(),
  changePassword: vi.fn(), resendVerificationEmail: vi.fn(),
}));
vi.mock("../../src/features/notifications/services/notification.service", () => ({
  getNotifications: vi.fn(), getUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn(),
}));

const account: AuthUser = { id: "account-workspace-fixture", email: "fixture@example.test", role: "RECEIVER" };
const profile: UserProfile = {
  displayName: "Community Kitchen", phone: null, preferredLocation: "Colombo",
  organizationName: "Community Kitchen", organizationType: "Charity", profileImageUrl: null,
};
const claimId = "2b74601a-badc-439b-b7c3-9bd2ac473df4";
const createdAt = "2026-12-23T10:00:00.000Z";
const firstId = "b594db95-eed9-4b8c-9faa-ee5758198b69";
const secondId = "b4df0a96-edef-432c-b0b0-104d98de820b";
const clients: QueryClient[] = [];
const refreshSession = vi.fn<() => Promise<void>>();
let notifications: Notification[];

function renderView(view: "profile" | "notifications" | "forgot" | "reset" | "verify", user = account) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } },
  });
  clients.push(client);

  const isPublic = view === "forgot" || view === "reset" || view === "verify";
  const context = createAuthContextValue(
    isPublic ? { status: "unauthenticated", user: null } : { status: "authenticated", user },
  );

  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ ...context, refreshSession }}>
        <MemoryRouter>
          {view === "profile" ? <ProfilePage /> : view === "notifications" ? <NotificationsPage /> : <AccountSecurityPage mode={view} />}
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/");
  refreshSession.mockResolvedValue(undefined);
  vi.mocked(authService.getOwnProfile).mockResolvedValue(profile);
  vi.mocked(authService.updateOwnProfile).mockResolvedValue(profile);
  vi.mocked(authService.getCurrentAccount).mockResolvedValue({ ...account, profile, emailVerifiedAt: null });
  vi.mocked(securityService.resendVerificationEmail).mockResolvedValue({ message: "Accepted" });
  vi.mocked(securityService.requestPasswordRecovery).mockResolvedValue({ message: "Accepted" });
  vi.mocked(securityService.verifyEmail).mockResolvedValue({ emailVerified: true });
  vi.mocked(securityService.resetPassword).mockResolvedValue({ passwordUpdated: true, requiresLogin: true });

  notifications = [
    { id: firstId, type: "CLAIM_CONFIRMED", title: "Reservation confirmed", message: "Your reservation is confirmed.", entityType: "CLAIM", entityId: claimId, readAt: null, createdAt },
    { id: secondId, type: "PICKUP_REMINDER", title: "Pickup reminder", message: "Your pickup is approaching.", entityType: "CLAIM", entityId: claimId, readAt: null, createdAt },
  ];
  vi.mocked(notificationService.getNotifications).mockImplementation(async (params) => {
    const data = notifications.filter((entry) => params?.status === "read" ? entry.readAt !== null : params?.status === "unread" ? entry.readAt === null : true).map((entry) => ({ ...entry }));
    return { success: true, data, meta: { page: params?.page ?? 1, limit: 15, total: data.length, totalPages: data.length ? 1 : 0 } };
  });
  vi.mocked(notificationService.getUnreadCount).mockImplementation(async () => ({ unreadCount: notifications.filter((item) => item.readAt === null).length }));
  vi.mocked(notificationService.markNotificationRead).mockImplementation(async (id) => {
    const item = notifications.find((entry) => entry.id === id);
    if (!item) throw new Error("Fixture notification not found.");
    item.readAt = createdAt;
    return { ...item };
  });
  vi.mocked(notificationService.markAllNotificationsRead).mockImplementation(async () => {
    const updatedCount = notifications.filter((entry) => entry.readAt === null).length;
    notifications = notifications.map((entry) => ({ ...entry, readAt: createdAt }));
    return { updatedCount };
  });
});

afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients.length = 0;
  window.history.replaceState(null, "", "/");
});

describe("Premium account workspace", () => {
  it("UI-A001 displays authoritative account details and unsaved form state", async () => {
    renderView("profile");
    const summary = within(await screen.findByRole("region", { name: "Account summary" }));
    expect(summary.getByRole("heading", { name: "Community Kitchen" })).toBeInTheDocument();
    expect(summary.getByText("Receiver account")).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveAttribute("readonly");
    await userEvent.type(screen.getByLabelText(/^Full name/), " updated");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Full name/)).toHaveValue(profile.displayName);
    expect(authService.updateOwnProfile).not.toHaveBeenCalled();
  });

  it("UI-A002 shows an unverified account and invokes the existing resend service", async () => {
    renderView("profile");
    const security = within(await screen.findByRole("region", { name: "Account security" }));
    expect(await security.findByText("Not verified")).toBeInTheDocument();
    await userEvent.click(security.getByRole("button", { name: "Resend verification email" }));
    expect(await security.findByText("If verification is required, check your email for further instructions.")).toBeInTheDocument();
    expect(securityService.resendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it("UI-A003 hides resend for an already verified account", async () => {
    vi.mocked(authService.getCurrentAccount).mockResolvedValue({ ...account, profile, emailVerifiedAt: createdAt });
    renderView("profile");
    const security = within(await screen.findByRole("region", { name: "Account security" }));
    expect(await security.findByText("Verified")).toBeInTheDocument();
    expect(security.queryByRole("button", { name: "Resend verification email" })).not.toBeInTheDocument();
  });

  it("UI-A004 retries unavailable verification status without assuming verification", async () => {
    vi.mocked(authService.getCurrentAccount).mockRejectedValueOnce(new Error("Network failure"));
    renderView("profile");
    const security = within(await screen.findByRole("region", { name: "Account security" }));
    expect(await security.findByText("Verification status unavailable.")).toBeInTheDocument();
    expect(security.queryByText("Verified")).not.toBeInTheDocument();
    await userEvent.click(security.getByRole("button", { name: "Refresh status" }));
    expect(await security.findByText("Not verified")).toBeInTheDocument();
  });

  it("UI-A005 password visibility is explicit and does not submit the form", async () => {
    renderView("profile");
    const security = within(await screen.findByRole("region", { name: "Account security" }));
    const current = security.getByLabelText(/^Current password/);
    expect(current).toHaveAttribute("type", "password");
    await userEvent.click(security.getByRole("button", { name: "Show current password" }));
    expect(current).toHaveAttribute("type", "text");
    expect(security.getByRole("button", { name: "Hide current password" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(security.getByRole("button", { name: "Hide current password" }));
    expect(current).toHaveAttribute("type", "password");
    expect(securityService.changePassword).not.toHaveBeenCalled();
  });

  it("UI-A006 renders real unread totals, messages and receiver reservation links", async () => {
    renderView("notifications");
    const card = within(await screen.findByRole("article", { name: "Reservation confirmed" }));
    expect(card.getByText("Your reservation is confirmed.")).toBeInTheDocument();
    expect(card.getByText("Unread")).toBeInTheDocument();
    expect(card.getByRole("link", { name: "View reservation" })).toHaveAttribute("href", `/receiver/claims/${claimId}`);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2 unread notifications"));
  });

  it("UI-A007 links donor notifications to donor-only reservation routes", async () => {
    renderView("notifications", { ...account, role: "DONOR" });
    const card = within(await screen.findByRole("article", { name: "Reservation confirmed" }));
    expect(card.getByRole("link", { name: "View reservation" })).toHaveAttribute("href", `/donor/claims/${claimId}`);
  });

  it("UI-A008 updates a single notification and filters real unread items", async () => {
    renderView("notifications");
    const card = within(await screen.findByRole("article", { name: "Reservation confirmed" }));
    await userEvent.click(card.getByRole("button", { name: "Mark as read" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("1 unread notification"));
    expect(notificationService.markNotificationRead).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("article", { name: "Reservation confirmed" })).toHaveFocus();
    expect(vi.mocked(notificationService.markNotificationRead).mock.calls[0]?.[0]).toBe(firstId);
    await userEvent.click(screen.getByRole("button", { name: "Unread" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Reservation confirmed" })).not.toBeInTheDocument());
    expect(await screen.findByRole("article", { name: "Pickup reminder" })).toBeInTheDocument();
    expect(notificationService.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 15, status: "unread" }, expect.anything());
  });

  it("UI-A009 marks all as read and restores an actionable empty filter", async () => {
    renderView("notifications");
    await screen.findByRole("article", { name: "Reservation confirmed" });
    await userEvent.click(screen.getByRole("button", { name: "Unread" }));
    await screen.findByRole("article", { name: "Pickup reminder" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark all as read" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(await screen.findByRole("heading", { name: "No unread notifications" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled());
    expect(notificationService.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Show all updates" }));
    expect(await screen.findByRole("article", { name: "Reservation confirmed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark as read" })).not.toBeInTheDocument();
  });

  it("UI-A010 retries a failed unread count independently", async () => {
    vi.mocked(notificationService.getUnreadCount).mockRejectedValueOnce(new Error("Unavailable"));
    renderView("notifications");
    expect(await screen.findByText("Unread count unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Retry unread count" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Mark all as read" })).toBeEnabled());
  });

  it("UI-A011 recovery confirmation remains generic and does not disclose account existence", async () => {
    renderView("forgot");
    await userEvent.type(screen.getByLabelText(/^Email address/), "fixture@example.test");
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("If the account is eligible, an email will be sent with further instructions.");
    expect(securityService.requestPasswordRecovery).toHaveBeenCalledExactlyOnceWith("fixture@example.test");
    expect(screen.getByRole("link", { name: "Continue to sign in" })).toHaveAttribute("href", "/login");
  });

  it("UI-A012 rejects missing reset links and offers a fresh link request", () => {
    renderView("reset");
    expect(screen.getByRole("alert")).toHaveTextContent("This security link is missing or invalid.");
    expect(screen.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute("href", "/forgot-password");
    expect(securityService.resetPassword).not.toHaveBeenCalled();
  });

  it("UI-A013 keeps a valid reset token out of the URL and rejects mismatched passwords", async () => {
    window.history.replaceState(null, "", `/#token=${"A".repeat(43)}`);
    renderView("reset");
    expect(window.location.hash).toBe("");
    const password = screen.getByLabelText(/^New password/);
    expect(password).toHaveAttribute("type", "password");
    await userEvent.type(password, "FixturePasswordOne!123");
    await userEvent.type(screen.getByLabelText(/^Confirm new password/), "FixturePasswordTwo!123");
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match.");
    expect(securityService.resetPassword).not.toHaveBeenCalled();
  });

  it("UI-A014 waits for intentional email verification and refreshes the session", async () => {
    const token = "B".repeat(43);
    window.history.replaceState(null, "", `/#token=${token}`);
    renderView("verify");
    expect(window.location.hash).toBe("");
    expect(securityService.verifyEmail).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Your email address has been verified successfully.");
    expect(securityService.verifyEmail).toHaveBeenCalledExactlyOnceWith(token);
    expect(refreshSession).toHaveBeenCalledTimes(1);
  });
  it("UI-A015 presents a genuine empty inbox without fabricated counts", async () => {
    notifications = [];
    renderView("notifications");
    expect(await screen.findByRole("heading", { name: "No notifications" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("0 unread notifications"));
    expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("UI-A016 displays safe mutation failure and keeps an unread notification", async () => {
    vi.mocked(notificationService.markNotificationRead).mockRejectedValueOnce(new Error("Internal fixture details"));
    renderView("notifications");
    const card = within(await screen.findByRole("article", { name: "Reservation confirmed" }));
    await userEvent.click(card.getByRole("button", { name: "Mark as read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to update notifications. Please try again.");
    expect(screen.queryByText("Internal fixture details")).not.toBeInTheDocument();
    expect(card.getByText("Unread")).toBeInTheDocument();
  });

  it("UI-A017 uses server pagination and resets the page on filter changes", async () => {
    vi.mocked(notificationService.getNotifications).mockImplementation(async (params) => ({
      success: true, data: notifications, meta: { page: params?.page ?? 1, limit: 15, total: 31, totalPages: 3 },
    }));
    renderView("notifications");
    await screen.findByRole("article", { name: "Reservation confirmed" });
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
    expect(notificationService.getNotifications).toHaveBeenLastCalledWith({ page: 2, limit: 15, status: "all" }, expect.anything());
    await userEvent.click(screen.getByRole("button", { name: "Unread" }));
    expect(await screen.findByText("Page 1 of 3")).toBeInTheDocument();
    expect(notificationService.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 15, status: "unread" }, expect.anything());
  });

});
