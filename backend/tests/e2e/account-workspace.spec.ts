import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { createListingFixtures, prisma } from "../helpers/listing-test-fixtures.js";

const BASE_URL = "http://127.0.0.1:5517";
const FIXTURE_PASSWORD = "FoodLoop-M2-Fixture-Only-2026!";
const viewports = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 900 },
  { width: 1440, height: 1000 },
] as const;

async function capture(page: Page, testInfo: TestInfo, name: string, widths: readonly number[] = [320, 390, 768, 1024, 1440]) {
  for (const viewport of viewports.filter((item) => widths.includes(item.width))) {
    await page.setViewportSize(viewport);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });
    const dimensions = await page.evaluate(() => ({
      available: document.documentElement.clientWidth,
      rendered: document.documentElement.scrollWidth,
    }));
    expect(dimensions.rendered, `${name} at ${viewport.width}px`).toBeLessThanOrEqual(dimensions.available + 1);
    await page.screenshot({
      path: testInfo.outputPath(`account-workspace-${name}-${viewport.width}.png`),
      animations: "disabled",
      fullPage: true,
    });
  }
}

async function login(page: Page, email: string, role: "donor" | "receiver") {
  await page.goto("/login");
  await page.getByPlaceholder("you@example.com", { exact: true }).fill(email);
  await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${BASE_URL}/${role}/dashboard`);
}

test("UI-E2E: responsive profiles and live notification inbox actions", async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();
    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    // Fixture-only verified account state; the receiver remains unverified.
    await prisma.user.update({ where: { id: donor.id }, data: { emailVerifiedAt: new Date() } });
    const category = await fixtures.createCategory();
    const first = await fixtures.publish(donor, category.id, {
      title: "Vegetable rice lunch packs", totalQuantity: 24,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const second = await fixtures.publish(donor, category.id, {
      title: "Fresh bakery assortment", totalQuantity: 12,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });

    const { processClaimNotification } = await import("../../src/modules/notifications/notification-projector.service.js");
    const claimIds: string[] = [];
    for (const listing of [first, second]) {
      const response = await fixtures.post(receiver, "/claims").send({
        listingId: listing.id, quantity: 2, acknowledged: true,
      }).expect(201);
      const claimId = response.body.data.id as string;
      claimIds.push(claimId);
      // Project the real committed event immediately instead of waiting on the
      // worker interval; deterministic delivery also handles concurrent replay.
      const event = await prisma.auditLog.findFirstOrThrow({
        where: { action: "CLAIM_CREATED", entityType: "CLAIM", entityId: claimId },
        orderBy: { createdAt: "desc" },
      });
      await processClaimNotification({
        id: event.id, action: event.action, entityId: claimId, createdAt: event.createdAt,
      });
    }

    const receiverContext = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await receiverContext.newPage();
      await login(page, receiver.email, "receiver");
      await page.getByRole("link", { name: "Profile", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/profile`);
      await expect(page.getByRole("heading", { name: "My profile", level: 1, exact: true })).toBeVisible();
      const summary = page.getByRole("region", { name: "Account summary", exact: true });
      const security = page.getByRole("region", { name: "Account security", exact: true });
      await expect(summary.getByText("Receiver account", { exact: true })).toBeVisible();
      await expect(security.getByText("Not verified", { exact: true })).toBeVisible();
      await expect(page.getByLabel("Email address", { exact: true })).toHaveJSProperty("readOnly", true);
      const name = page.locator('input[name="displayName"]');
      await name.fill("Community Kitchen Volunteer");
      await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Discard changes", exact: true }).click();
      await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(0);
      await name.fill("Community Kitchen Volunteer");
      await page.getByRole("button", { name: "Save changes", exact: true }).click();
      await expect(summary.getByRole("heading", { name: "Community Kitchen Volunteer", exact: true })).toBeVisible();
      await page.reload();
      await expect(summary.getByRole("heading", { name: "Community Kitchen Volunteer", exact: true })).toBeVisible();
      await expect(security.getByText("Not verified", { exact: true })).toBeVisible();

      const currentPassword = security.locator('input[name="currentPassword"]');
      await expect(currentPassword).toHaveAttribute("type", "password");
      await security.getByRole("button", { name: "Show current password", exact: true }).click();
      await expect(currentPassword).toHaveAttribute("type", "text");
      await security.getByRole("button", { name: "Hide current password", exact: true }).click();
      await expect(currentPassword).toHaveAttribute("type", "password");
      // No passwords are entered or captured in the visual review.
      await capture(page, testInfo, "receiver-profile");

      await page.getByRole("link", { name: "Notifications", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/notifications`);
      await expect(page.getByRole("heading", { name: "Notifications", level: 1, exact: true })).toBeVisible();
      const count = page.getByRole("status");
      const firstCard = page.getByRole("article", { name: "Reservation confirmed", exact: true }).filter({ hasText: first.title });
      const secondCard = page.getByRole("article", { name: "Reservation confirmed", exact: true }).filter({ hasText: second.title });
      await expect(firstCard).toBeVisible();
      await expect(secondCard).toBeVisible();
      await expect(count).toHaveText(/2\s+unread notifications/);
      await expect(firstCard.getByRole("link", { name: "View reservation", exact: true })).toHaveAttribute("href", `/receiver/claims/${claimIds[0]}`);
      await expect(page.getByText("New food reservation", { exact: true })).toHaveCount(0);
      await capture(page, testInfo, "inbox");

      await firstCard.getByRole("button", { name: "Mark as read", exact: true }).click();
      await expect(count).toHaveText(/1\s+unread notification/);
      await expect(firstCard.getByRole("button", { name: "Mark as read", exact: true })).toHaveCount(0);
      await capture(page, testInfo, "inbox-mixed", [390, 1440]);
      await page.getByRole("button", { name: "Unread", exact: true }).click();
      await expect(secondCard).toBeVisible();
      await expect(firstCard).toHaveCount(0);
      await page.getByRole("button", { name: "Mark all as read", exact: true }).click();
      await expect(page.getByRole("heading", { name: "No unread notifications", exact: true })).toBeVisible();
      await expect(count).toHaveText(/0\s+unread notifications/);
      await expect(page.getByRole("button", { name: "Mark all as read", exact: true })).toBeDisabled();
      await capture(page, testInfo, "inbox-empty", [390, 1440]);

      await page.getByRole("button", { name: "Show all updates", exact: true }).click();
      await expect(firstCard).toBeVisible();
      await expect(firstCard.getByRole("button", { name: "Mark as read", exact: true })).toHaveCount(0);
      await firstCard.getByRole("link", { name: "View reservation", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/claims/${claimIds[0]}`);
      await expect(page.getByRole("heading", { name: "Reservation details", level: 1, exact: true })).toBeVisible();
    } finally {
      await receiverContext.close();
    }

    const donorContext = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await donorContext.newPage();
      await login(page, donor.email, "donor");
      await page.goto("/profile");
      const summary = page.getByRole("region", { name: "Account summary", exact: true });
      const security = page.getByRole("region", { name: "Account security", exact: true });
      await expect(summary.getByText("Donor account", { exact: true })).toBeVisible();
      await expect(security.getByText("Verified", { exact: true })).toBeVisible();
      await expect(security.getByRole("button", { name: "Resend verification email", exact: true })).toHaveCount(0);
      await capture(page, testInfo, "donor-profile", [390, 1440]);

      await page.goto("/notifications");
      const card = page.getByRole("article", { name: "New food reservation", exact: true }).filter({ hasText: first.title });
      await expect(card).toBeVisible();
      await expect(card.getByRole("link", { name: "View reservation", exact: true })).toHaveAttribute("href", `/donor/claims/${claimIds[0]}`);
      // Marking all notifications as the receiver must not change the donor count.
      await expect(page.getByRole("status")).toHaveText(/2\s+unread notifications/);
    } finally {
      await donorContext.close();
    }

    const freshReceiver = await fixtures.createAccount("RECEIVER");
    const freshContext = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await freshContext.newPage();
      await login(page, freshReceiver.email, "receiver");
      await page.goto("/notifications");
      await expect(page.getByRole("heading", { name: "No notifications", exact: true })).toBeVisible();
      await expect(page.getByRole("status")).toHaveText(/0\s+unread notifications/);
      await capture(page, testInfo, "empty-inbox", [390, 1440]);
    } finally {
      await freshContext.close();
    }
  } finally {
    await fixtures.cleanup();
  }
});

test("UI-E2E: responsive public account recovery and invalid-link states", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ baseURL: BASE_URL });
  try {
    const page = await context.newPage();
    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { name: "Forgot your password?", level: 1, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send reset link", exact: true })).toBeVisible();
    await capture(page, testInfo, "forgot-password", [320, 390, 1440]);

    // Syntactically valid dummy strings only; never submit them or capture
    // real security tokens. The UI must remove the fragment from the address.
    await page.goto(`/reset-password#token=${"A".repeat(43)}`);
    await expect(page).toHaveURL(`${BASE_URL}/reset-password`);
    await expect(page.getByRole("heading", { name: "Create a new password", level: 1, exact: true })).toBeVisible();
    await expect(page.locator('input[name="newPassword"]')).toHaveAttribute("type", "password");
    await capture(page, testInfo, "reset-password", [320, 390, 1440]);

    await page.goto(`/verify-email#token=${"B".repeat(43)}`);
    await expect(page).toHaveURL(`${BASE_URL}/verify-email`);
    await expect(page.getByRole("button", { name: "Verify email", exact: true })).toBeVisible();
    await capture(page, testInfo, "verify-email", [390, 1440]);

    await page.goto("/reset-password");
    await expect(page.getByRole("alert")).toHaveText(/This security link is missing or invalid/);
    await expect(page.getByRole("link", { name: "Request a new reset link", exact: true })).toHaveAttribute("href", "/forgot-password");
    await capture(page, testInfo, "invalid-reset-link", [390, 1440]);

    await page.goto("/verify-email");
    await expect(page.getByRole("alert")).toHaveText(/This security link is missing or invalid/);
    await expect(page.getByRole("link", { name: "Return to sign in", exact: true })).toHaveAttribute("href", "/login");
    await capture(page, testInfo, "invalid-verification-link", [390, 1440]);
  } finally {
    await context.close();
  }
});
