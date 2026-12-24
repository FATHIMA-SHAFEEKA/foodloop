import { expect, test } from "@playwright/test";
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

test("UI-E2E: populated donor dashboard shows server totals, chronological pickups and working detail links", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();
    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    const category = await fixtures.createCategory();

    // Intentionally publish the later pickup first.
    const later = await fixtures.publish(donor, category.id, {
      title: "Fresh bakery assortment",
      totalQuantity: 12,
      pickupDeadline: new Date(Date.now() + 120 * 60_000).toISOString(),
    });
    const earlier = await fixtures.publish(donor, category.id, {
      title: "Vegetable rice lunch packs",
      totalQuantity: 24,
      pickupDeadline: new Date(Date.now() + 45 * 60_000).toISOString(),
    });

    await fixtures.post(receiver, "/claims")
      .send({ listingId: later.id, quantity: 4, acknowledged: true })
      .expect(201);
    const reservation = await fixtures.post(receiver, "/claims")
      .send({ listingId: earlier.id, quantity: 8, acknowledged: true })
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
      await expect(page.getByRole("heading", { name: "Your contribution matters.", exact: true })).toBeVisible();

      const overview = page.getByRole("region", { name: "Donation statistics" });
      for (const [label, value] of [
        ["Active listings", "2"],
        ["Available portions", "24"],
        ["Reserved portions", "12"],
        ["Collected portions", "0"],
      ] as const) {
        await expect(overview.getByText(label, { exact: true }).locator("..").locator("dd")).toHaveText(value);
      }

      const pickups = page.getByRole("region", { name: "Upcoming pickups" });
      const pickupLinks = pickups.getByRole("link", { name: /Manage pickup:/ });
      await expect(pickupLinks).toHaveCount(2);
      await expect(pickupLinks.first()).toHaveAttribute("href", `/donor/claims/${claimId}`);
      await expect(pickups.getByText("Due within an hour", { exact: true })).toBeVisible();

      const listing = page.getByRole("article", { name: "Vegetable rice lunch packs" });
      await expect(listing.getByText("Available", { exact: true }).locator("..").locator("dd")).toHaveText("16");
      await expect(listing.getByText("Reserved", { exact: true }).locator("..").locator("dd")).toHaveText("8");

      const impact = page.getByRole("region", { name: "Your food impact" });
      await expect(impact.getByText("Portions redistributed", { exact: true }).locator("..").getByText("0", { exact: true }))
        .toBeVisible();
      await expect(impact.getByText("Listings published", { exact: true }).locator("..").getByText("2", { exact: true }))
        .toBeVisible();

      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });

        const dimensions = await page.evaluate(() => ({
          available: document.documentElement.clientWidth,
          rendered: document.documentElement.scrollWidth,
        }));
        expect(dimensions.rendered, `Populated donor dashboard at ${viewport.width}px`)
          .toBeLessThanOrEqual(dimensions.available + 1);

        await page.screenshot({
          path: testInfo.outputPath(`donor-dashboard-populated-${viewport.width}.png`),
          animations: "disabled",
          fullPage: true,
        });
      }

      await pickupLinks.first().click();
      await expect(page).toHaveURL(`${BASE_URL}/donor/claims/${claimId}`);
      await expect(page.getByRole("heading", { name: "Reservation details", exact: true })).toBeVisible();

      await page.getByRole("link", { name: "FoodLoop home", exact: true }).click();
      await expect(page).toHaveURL(`${BASE_URL}/donor/dashboard`);
      await page.getByRole("link", { name: "View listing: Vegetable rice lunch packs" }).click();
      await expect(page).toHaveURL(`${BASE_URL}/donor/listings/${earlier.id}`);
      await expect(page.getByRole("heading", { name: "Vegetable rice lunch packs", level: 1, exact: true })).toBeVisible();
    } finally {
      await context.close();
    }
  } finally {
    await fixtures.cleanup();
  }
});
