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

async function capture(
  page: Page,
  testInfo: TestInfo,
  name: string,
  widths: readonly number[] = [320, 390, 768, 1024, 1440],
) {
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
      path: testInfo.outputPath(`receiver-discovery-${name}-${viewport.width}.png`),
      animations: "disabled",
      fullPage: true,
    });
  }
}

test("UI-E2E: receiver dashboard, public discovery and food detail layouts", async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();
    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    const category = await fixtures.createCategory();
    const reservedListing = await fixtures.publish(donor, category.id, {
      title: "Vegetable rice lunch packs",
      totalQuantity: 24,
      pickupDeadline: new Date(Date.now() + 30 * 60_000).toISOString(),
    });
    const availableListing = await fixtures.publish(donor, category.id, {
      title: "Fresh bakery assortment",
      totalQuantity: 12,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const reservation = await fixtures.post(receiver, "/claims")
      .send({ listingId: reservedListing.id, quantity: 8, acknowledged: true })
      .expect(201);
    const claimId = reservation.body.data.id as string;

    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByPlaceholder("you@example.com", { exact: true }).fill(receiver.email);
      await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/dashboard`);
      await expect(page.getByRole("heading", { name: "Receiver dashboard", exact: true })).toBeVisible();

      const stats = page.getByRole("region", { name: "Receiver statistics" });
      await expect(stats.getByText("Active reservations", { exact: true }).locator("..")).toHaveText(/Active reservations\s*1/);
      const pickups = page.getByRole("region", { name: "Upcoming pickups" });
      await expect(pickups.getByText("8 reserved portions", { exact: true })).toBeVisible();
      await expect(pickups.getByText("Due within an hour", { exact: true })).toBeVisible();
      await expect(pickups.getByRole("link", { name: `View reservation: ${reservedListing.title}` }))
        .toHaveAttribute("href", `/receiver/claims/${claimId}`);
      const recommended = page.getByRole("region", { name: "Recommended food" });
      await expect(recommended.getByRole("article", { name: availableListing.title }).getByText("No photograph available")).toBeVisible();
      await expect(page.getByText("Reservations made", { exact: true })).toBeVisible();
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toHaveCount(0);
      await capture(page, testInfo, "dashboard");

      await recommended.getByRole("link", { name: "Explore all food" }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/browse`);
      await expect(page.getByRole("heading", { name: "Browse food", exact: true })).toBeVisible();
      await page.getByLabel("Food category", { exact: true }).selectOption(category.id);
      const availableCard = page.getByRole("article", { name: availableListing.title });
      const reservedCard = page.getByRole("article", { name: reservedListing.title });
      await expect(availableCard.getByText("12", { exact: true })).toBeVisible();
      await expect(reservedCard.getByText("16", { exact: true })).toBeVisible();
      await expect(availableCard.getByText("No photograph available")).toBeVisible();
      await expect(reservedCard.getByText("No photograph available")).toBeVisible();
      await expect(page.getByText("2 listings found", { exact: true })).toBeVisible();
      await capture(page, testInfo, "browse");

      await page.getByRole("searchbox", { name: "Search food", exact: true }).fill("unique-no-matching-food-27f");
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await expect(page.getByRole("heading", { name: "No food listings found", exact: true })).toBeVisible();
      await capture(page, testInfo, "no-results", [390, 1440]);
      await page.getByRole("button", { name: "Show all available food", exact: true }).click();
      await expect(page.getByLabel("Food category", { exact: true })).toHaveValue("");
      await page.getByRole("searchbox", { name: "Search food", exact: true }).fill(availableListing.title);
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await expect(availableCard).toBeVisible();
      await expect(reservedCard).toHaveCount(0);

      await availableCard.getByRole("link", { name: "View food details", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/browse/${availableListing.id}`);
      await expect(page.getByRole("heading", { name: availableListing.title, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Food information", exact: true })).toBeVisible();
      await expect(page.getByText("No photograph available", { exact: true })).toBeVisible();
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Private simulated instructions", { exact: true })).toHaveCount(0);
      const confirm = page.getByRole("button", { name: "Confirm reservation - 1 portion", exact: true });
      await expect(confirm).toBeDisabled();
      await capture(page, testInfo, "details");
      await page.getByRole("checkbox", { name: /I have reviewed the food description/i }).check();
      await expect(confirm).toBeEnabled();
      await page.getByRole("button", { name: "Increase portions", exact: true }).click();
      await expect(page.getByRole("button", { name: "Confirm reservation - 2 portions", exact: true })).toBeEnabled();
      // Do not create a second reservation here: the original lifecycle E2E covers that mutation.
      await page.getByRole("link", { name: "Back to browse", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/browse`);
    } finally {
      await context.close();
    }
  } finally {
    await fixtures.cleanup();
  }
});
