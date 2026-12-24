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

for (const role of ["DONOR", "RECEIVER"] as const) {
  const rolePath = role.toLowerCase();
  const dashboardPath = `/${rolePath}/dashboard`;
  const dashboardTitle = role === "DONOR"
    ? "Your contribution matters."
    : "Receiver dashboard";

  test(`UI-E2E: ${rolePath} responsive workspace navigation`, async ({ browser }, testInfo) => {
    test.setTimeout(180_000);

    const fixtures = createListingFixtures();

    try {
      await fixtures.connect();
      const account = await fixtures.createAccount(role);
      const context = await browser.newContext({ baseURL: BASE_URL });

      try {
        const page = await context.newPage();
        await page.goto("/login");
        await page.getByPlaceholder("you@example.com", { exact: true }).fill(account.email);
        await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(page).toHaveURL(`${BASE_URL}${dashboardPath}`);
        await expect(page.getByRole("heading", { name: dashboardTitle, exact: true })).toBeVisible();

        if (role === "DONOR") {
          await expect(page.getByText("No upcoming pickups", { exact: true })).toBeVisible();
          await expect(page.getByText("Portions redistributed", { exact: true })).toBeVisible();
        }

        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          const desktop = viewport.width >= 1024;
          const visibleNav = page.getByRole("navigation", {
            name: desktop ? "Desktop navigation" : "Mobile navigation",
          });
          const hiddenNav = page.getByRole("navigation", {
            name: desktop ? "Mobile navigation" : "Desktop navigation",
          });

          await expect(visibleNav).toBeVisible();
          await expect(hiddenNav).toBeHidden();
          await expect(visibleNav.getByRole("link", {
            name: desktop ? "Dashboard" : "Home dashboard", exact: true,
          })).toHaveAttribute("aria-current", "page");

          const destination = role === "DONOR" ? "Post food" : "Browse food";
          const unauthorized = role === "DONOR" ? "Browse food" : "Post food";
          await expect(visibleNav.getByRole("link", { name: destination, exact: true })).toBeVisible();
          await expect(visibleNav.getByRole("link", { name: unauthorized, exact: true })).toHaveCount(0);
          await expect(page.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: "Profile", exact: true })).toBeVisible();
          await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();

          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all(
              Array.from(document.images, (image) => image.decode().catch(() => undefined)),
            );
            window.scrollTo(0, 0);
          });

          const dimensions = await page.evaluate(() => ({
            available: document.documentElement.clientWidth,
            rendered: document.documentElement.scrollWidth,
          }));
          const screenshot = testInfo.outputPath(`workspace-${rolePath}-${viewport.width}.png`);
          await page.screenshot({ path: screenshot, animations: "disabled" });
          expect(dimensions.rendered, `${rolePath} at ${viewport.width}px`)
            .toBeLessThanOrEqual(dimensions.available + 1);

          // Exercise real routes at mobile and desktop sizes.
          if (viewport.width === 390 || viewport.width === 1440) {
            const path = role === "DONOR" ? "/donor/listings/create" : "/receiver/browse";
            const title = role === "DONOR" ? "Publish surplus food" : "Browse food";

            await visibleNav.getByRole("link", { name: destination, exact: true }).click();
            await expect(page).toHaveURL(`${BASE_URL}${path}`);
            await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
            await expect(visibleNav.getByRole("link", { name: destination, exact: true }))
              .toHaveAttribute("aria-current", "page");

            if (role === "DONOR") {
              await expect(visibleNav.getByRole("link", { name: "My listings", exact: true }))
                .not.toHaveAttribute("aria-current", "page");
            }

            await page.getByRole("link", { name: "Notifications", exact: true }).click();
            await expect(page).toHaveURL(`${BASE_URL}/notifications`);
            await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();

            await page.getByRole("link", { name: "Profile", exact: true }).click();
            await expect(page).toHaveURL(`${BASE_URL}/profile`);
            await expect(page.getByRole("heading", { name: "My profile", exact: true })).toBeVisible();

            await page.getByRole("link", { name: "FoodLoop home", exact: true }).click();
            await expect(page).toHaveURL(`${BASE_URL}${dashboardPath}`);
            await expect(page.getByRole("heading", { name: dashboardTitle, exact: true })).toBeVisible();
          }
        }
      } finally {
        await context.close();
      }
    } finally {
      await fixtures.cleanup();
    }
  });
}
