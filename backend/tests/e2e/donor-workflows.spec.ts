import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { createListingFixtures } from "../helpers/listing-test-fixtures.js";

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
      path: testInfo.outputPath(`donor-workflow-${name}-${viewport.width}.png`),
      animations: "disabled",
      fullPage: true,
    });
  }
}

test("UI-E2E: donor publishing, listing management and verified collection layouts", async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();
    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    const category = await fixtures.createCategory();
    const listing = await fixtures.publish(donor, category.id, {
      title: "Vegetable rice lunch packs",
      totalQuantity: 24,
      pickupDeadline: new Date(Date.now() + 90 * 60_000).toISOString(),
    });
    const editable = await fixtures.publish(donor, category.id, {
      title: "Fresh bakery assortment",
      totalQuantity: 12,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const reservation = await fixtures.post(receiver, "/claims")
      .send({ listingId: listing.id, quantity: 8, acknowledged: true })
      .expect(201);
    const claimId = reservation.body.data.id as string;

    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByPlaceholder("you@example.com", { exact: true }).fill(donor.email);
      await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/donor/dashboard`);

      await page.goto("/donor/listings");
      await expect(page.getByRole("heading", { name: "My listings", exact: true })).toBeVisible();
      const listingCard = page.getByRole("article", { name: listing.title });
      await expect(listingCard).toBeVisible();
      await expect(listingCard.getByRole("region", { name: "Inventory breakdown" }).getByText("16", { exact: true })).toBeVisible();
      await capture(page, testInfo, "listings");

      await page.getByLabel("Listing status", { exact: true }).selectOption("CANCELLED");
      await expect(page.getByRole("heading", { name: "No listings found", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Clear status filter", exact: true }).click();
      await expect(listingCard).toBeVisible();

      await listingCard.getByRole("link", { name: "View details", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/donor/listings/${listing.id}`);
      await expect(page.getByRole("heading", { name: listing.title, exact: true })).toBeVisible();
      await expect(page.getByText("8 portions", { exact: true })).toBeVisible();
      await expect(page.getByText("No food photographs yet.", { exact: true })).toBeVisible();
      await capture(page, testInfo, "listing-details");

      await page.getByRole("button", { name: "Cancel listing", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Cancel this listing?" });
      await expect(dialog).toBeVisible();
      await capture(page, testInfo, "cancellation", [390, 1440]);
      await dialog.getByRole("button", { name: "Keep listing", exact: true }).click();
      await expect(dialog).toBeHidden();

      await page.getByRole("link", { name: "Edit listing", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Quantity-only editing", exact: true })).toBeVisible();
      await expect(page.locator('[name="title"]')).toHaveCount(0);
      await expect(page.locator('[name="totalQuantity"]')).toHaveAttribute("min", "8");
      await capture(page, testInfo, "restricted-edit", [390, 1440]);

      await page.goto(`/donor/listings/${editable.id}/edit`);
      await expect(page.getByRole("heading", { name: "Edit food listing", exact: true })).toBeVisible();
      await expect(page.locator('[name="title"]')).toHaveValue(editable.title);
      await capture(page, testInfo, "edit");

      await page.goto("/donor/listings/create");
      await expect(page.getByRole("heading", { name: "Publish surplus food", exact: true })).toBeVisible();
      await expect(page.locator('[name="title"]')).toBeVisible();
      await capture(page, testInfo, "publish");

      await page.goto("/donor/claims");
      await expect(page.getByRole("heading", { name: "Incoming claims", exact: true })).toBeVisible();
      await page.getByLabel("Select a food listing", { exact: true }).selectOption(listing.id);
      await expect(page.getByText("8 portions", { exact: true })).toBeVisible();
      await capture(page, testInfo, "reservations");

      await page.goto(`/donor/claims/${claimId}`);
      await expect(page.getByRole("heading", { name: "Handover overview", exact: true })).toBeVisible();
      const codeInput = page.getByLabel("Six-digit pickup code", { exact: true });
      await expect(codeInput).toBeVisible();
      await expect(page.getByRole("button", { name: "Verify pickup code", exact: true })).toBeDisabled();
      await capture(page, testInfo, "pickup");

      const codeResponse = await fixtures.get(receiver, `/claims/${claimId}/pickup-code`).expect(200);
      const pickupCode = codeResponse.body.data.pickupCode as string;
      await page.setViewportSize({ width: 390, height: 844 });
      await codeInput.fill(pickupCode);
      await page.getByRole("button", { name: "Verify pickup code", exact: true }).click();
      const confirm = page.getByRole("button", { name: "Confirm collection", exact: true });
      await expect(confirm).toBeDisabled();
      await capture(page, testInfo, "verified", [390, 1440]);
      await page.getByRole("checkbox", { name: /I confirm that the receiver has collected all reserved portions/i }).check();
      await expect(confirm).toBeEnabled();
      await confirm.click();
      await expect(page.getByRole("heading", { name: "Collection completed", exact: true }).first()).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: "Collection completed", exact: true })).toBeVisible();
      await expect(page.getByText("8 portions collected.", { exact: true })).toBeVisible();
      await capture(page, testInfo, "completed", [390, 1440]);
    } finally {
      await context.close();
    }
  } finally {
    await fixtures.cleanup();
  }
});
