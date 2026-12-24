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
      path: testInfo.outputPath(`receiver-workflow-${name}-${viewport.width}.png`),
      animations: "disabled",
      mask: [page.locator(".reservation-code-digits")],
      maskColor: "#dbeafe",
      fullPage: true,
    });
  }
}

test("UI-E2E: receiver reservations, protected pickup, cancellation and collection receipt layouts", async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();
    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    const category = await fixtures.createCategory();
    const activeListing = await fixtures.publish(donor, category.id, {
      title: "Vegetable rice lunch packs", totalQuantity: 24,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const newListing = await fixtures.publish(donor, category.id, {
      title: "Fresh bakery assortment", totalQuantity: 12,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const collectedListing = await fixtures.publish(donor, category.id, {
      title: "Community kitchen meal boxes", totalQuantity: 10,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });

    const activeResponse = await fixtures.post(receiver, "/claims")
      .send({ listingId: activeListing.id, quantity: 8, acknowledged: true }).expect(201);
    const activeId = activeResponse.body.data.id as string;

    const collectedResponse = await fixtures.post(receiver, "/claims")
      .send({ listingId: collectedListing.id, quantity: 4, acknowledged: true }).expect(201);
    const collectedId = collectedResponse.body.data.id as string;
    const codeResponse = await fixtures.get(receiver, `/claims/${collectedId}/pickup-code`).expect(200);
    await fixtures.post(donor, "/pickup/verify")
      .send({ claimId: collectedId, code: codeResponse.body.data.pickupCode }).expect(200);
    await fixtures.post(donor, `/claims/${collectedId}/collect`).send({}).expect(200);

    const context = await browser.newContext({ baseURL: BASE_URL });
    try {
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByPlaceholder("you@example.com", { exact: true }).fill(receiver.email);
      await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/dashboard`);

      await page.goto("/receiver/claims");
      await expect(page.getByRole("heading", { name: "My Reservations", exact: true })).toBeVisible();
      const active = page.getByRole("article", { name: activeListing.title });
      const collected = page.getByRole("article", { name: collectedListing.title });
      await expect(active.getByText("8", { exact: true })).toBeVisible();
      await expect(collected.getByText("Collected", { exact: true })).toBeVisible();
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toHaveCount(0);
      await expect(page.getByText("2 reservations", { exact: true })).toBeVisible();
      await capture(page, testInfo, "history");

      await page.getByRole("button", { name: "Expired", exact: true }).click();
      await expect(page.getByRole("heading", { name: "No reservations found", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Show all reservations", exact: true }).click();
      await expect(active).toBeVisible();

      await active.getByRole("link", { name: "View reservation", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/receiver/claims/${activeId}`);
      await expect(page.getByRole("heading", { name: "Reservation details", exact: true })).toBeVisible();
      const reveal = page.getByRole("button", { name: "Show pickup information", exact: true });
      await expect(reveal).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator(".reservation-code-digits")).toHaveCount(0);
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toHaveCount(0);
      await capture(page, testInfo, "active");

      await reveal.click();
      await expect(page.locator(".reservation-code-digit")).toHaveCount(6);
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toBeVisible();
      // Only isolated fixture details, with the pickup credential masked in every capture.
      await capture(page, testInfo, "pickup-revealed", [320, 390, 1440]);
      await page.getByRole("button", { name: "Hide pickup information", exact: true }).click();
      await expect(page.locator(".reservation-code-digits")).toHaveCount(0);
      await expect(page.getByText("Private simulated pickup address", { exact: true })).toHaveCount(0);

      await page.goto(`/receiver/browse/${newListing.id}`);
      await expect(page.getByRole("heading", { name: newListing.title, exact: true })).toBeVisible();
      await page.getByRole("checkbox", { name: /I have reviewed the food description/i }).check();
      await page.getByRole("button", { name: "Confirm reservation - 1 portion", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Reservation confirmed", exact: true })).toBeVisible();
      await expect(page.getByText("Reservation successful", { exact: true })).toBeVisible();
      await capture(page, testInfo, "confirmation", [390, 1440]);
      await page.getByRole("link", { name: "View reservation", exact: true }).click();
      await expect(page.getByRole("heading", { name: newListing.title, exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Cancel reservation", exact: true }).click();
      const decision = page.getByRole("region", { name: "Cancel this reservation?" });
      await expect(decision).toBeVisible();
      await capture(page, testInfo, "cancel-confirmation", [320, 390, 1440]);
      await decision.getByRole("button", { name: "Keep reservation", exact: true }).click();
      await expect(decision).toBeHidden();
      await page.getByRole("button", { name: "Cancel reservation", exact: true }).click();
      await decision.getByRole("button", { name: "Confirm cancellation", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Reservation cancelled", exact: true })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: "Reservation cancelled", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Show pickup information", exact: true })).toHaveCount(0);
      await capture(page, testInfo, "cancelled", [390, 1440]);

      await page.goto(`/receiver/claims/${collectedId}`);
      const receipt = page.getByRole("region", { name: "Collection receipt" });
      await expect(receipt.getByText("4", { exact: true })).toBeVisible();
      await expect(receipt.getByText("Portions collected", { exact: true })).toBeVisible();
      await expect(page.getByText("Food collected", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Show pickup information", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Cancel reservation", exact: true })).toHaveCount(0);
      await capture(page, testInfo, "collected", [390, 1440]);
    } finally {
      await context.close();
    }
  } finally {
    await fixtures.cleanup();
  }
});
