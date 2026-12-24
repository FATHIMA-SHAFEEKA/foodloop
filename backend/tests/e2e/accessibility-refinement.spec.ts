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

async function assertReflow(page: Page, name: string) {
  const dimensions = await page.evaluate(() => ({
    available: document.documentElement.clientWidth,
    rendered: document.documentElement.scrollWidth,
  }));
  expect(dimensions.rendered, `${name}: no horizontal document overflow`)
    .toBeLessThanOrEqual(dimensions.available + 1);
}

async function visualCheck(page: Page, testInfo: TestInfo, name: string) {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined)));
    });
    await assertReflow(page, `${name} at ${viewport.width}px`);
    if (viewport.width === 320 || viewport.width === 1440) {
      // Viewport captures show fixed navigation in its real position.
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        window.scrollTo(0, 0);
      });
      await page.screenshot({
        path: testInfo.outputPath(`ui-quality-${name}-${viewport.width}.png`),
        animations: "disabled",
      });
    }
  }
}

async function checkInputBoundary(page: Page) {
  const field = page.getByPlaceholder("you@example.com", { exact: true });
  const ratio = await field.evaluate((element) => {
    const style = getComputedStyle(element);
    function luminance(color: string) {
      const values = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      if (values.length !== 3) return NaN;
      const [red, green, blue] = values.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045
          ? channel / 12.92
          : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    }
    const border = luminance(style.borderTopColor);
    const background = luminance(style.backgroundColor);
    return (Math.max(border, background) + 0.05) / (Math.min(border, background) + 0.05);
  });
  expect(ratio, "Visible email input boundary contrast").toBeGreaterThanOrEqual(3);
}

test("UI-E2E: public titles, skip navigation, form boundary contrast and responsive reflow", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ baseURL: BASE_URL, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.setViewportSize(viewports[0]);
    await page.goto("/");
    await expect(page).toHaveTitle("FoodLoop — Surplus Food Redistribution");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

    const skip = page.getByRole("link", { name: "Skip to content", exact: true });
    const main = page.getByRole("main");
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(main).toBeFocused();
    await expect(page).toHaveURL(`${BASE_URL}/`);
    await visualCheck(page, testInfo, "public-home");

    const navigation = page.getByRole("navigation", { name: "Public navigation" });
    await navigation.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeVisible();
    await expect(page).toHaveTitle("Sign in | FoodLoop");
    await expect(main).toBeFocused();
    await checkInputBoundary(page);
    await visualCheck(page, testInfo, "public-login");

    await navigation.getByRole("link", { name: "Get started", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Create your account", level: 1 })).toBeVisible();
    await expect(page).toHaveTitle("Create your account | FoodLoop");
    await expect(main).toBeFocused();
    await visualCheck(page, testInfo, "public-register");
  } finally {
    await context.close();
  }
});

for (const role of ["DONOR", "RECEIVER"] as const) {
  const rolePath = role.toLowerCase();
  test(`UI-E2E: ${rolePath} keyboard focus visibility and safe dialog dismissal`, async ({ browser }, testInfo) => {
    test.setTimeout(180_000);
    const fixtures = createListingFixtures();
    try {
      await fixtures.connect();
      const account = await fixtures.createAccount(role);
      const category = await fixtures.createCategory();
      const sampleListingTitle = "Vegetable rice lunch packs";

      if (role === "RECEIVER") {
        const donor = await fixtures.createAccount("DONOR");

        await fixtures.publish(donor, category.id, {
          title: sampleListingTitle,
          totalQuantity: 24,
          pickupDeadline: new Date(
            Date.now() + 120 * 60_000,
          ).toISOString(),
        });
      }

      const context = await browser.newContext({ baseURL: BASE_URL, reducedMotion: "reduce" });
      try {
        const page = await context.newPage();
        await page.setViewportSize(viewports[1]);
        await page.goto("/login");
        await page.getByPlaceholder("you@example.com", { exact: true }).fill(account.email);
        await page.getByPlaceholder("Enter your password", { exact: true }).fill(FIXTURE_PASSWORD);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(page).toHaveURL(`${BASE_URL}/${rolePath}/dashboard`);
        await expect(page).toHaveTitle(role === "DONOR" ? "Donor dashboard | FoodLoop" : "Receiver dashboard | FoodLoop");
        const main = page.getByRole("main");

        const destination = role === "DONOR" ? "Post food" : "Browse food";
        const sectionPath = role === "DONOR" ? "/donor/listings/create" : "/receiver/browse";
        const sectionTitle = role === "DONOR" ? "Publish surplus food" : "Browse food";
        await page.getByRole("navigation", { name: "Mobile navigation" })
          .getByRole("link", { name: destination, exact: true }).click();
        await expect(page).toHaveURL(`${BASE_URL}${sectionPath}`);
        await expect(page.getByRole("heading", { name: sectionTitle, level: 1, exact: true })).toBeVisible();
        await expect(page).toHaveTitle(`${sectionTitle} | FoodLoop`);
        await expect(main).toBeFocused();
        if (role === "DONOR") {
          await expect(
            page.locator('[name="title"]'),
          ).toBeVisible();

          const categoryField = page.locator(
            'select[name="categoryId"]',
          );

          await expect(categoryField).toBeVisible();

          await expect(
            categoryField.getByRole("option", {
              name: category.name,
              exact: true,
            }),
          ).toHaveCount(1);
        } else {
          await page.getByLabel("Food category", {
            exact: true,
          }).selectOption(category.id);

          const card = page.getByRole("article", {
            name: sampleListingTitle,
          });

          await expect(card).toBeVisible();

          await expect(
            card.getByText("24", { exact: true }),
          ).toBeVisible();

          await expect(
            page.getByText("1 listing found", {
              exact: true,
            }),
          ).toBeVisible();
        }

        await visualCheck(page, testInfo, `${rolePath}-primary`);

        await page.getByRole("link", { name: "Profile", exact: true }).click();
        await expect(page.getByRole("heading", { name: "My profile", level: 1, exact: true })).toBeVisible();
        await expect(page).toHaveTitle("My profile | FoodLoop");
        await expect(main).toBeFocused();
        await visualCheck(page, testInfo, `${rolePath}-profile`);

        // Start from a fresh mobile document, use only the keyboard to skip
        // navigation, then move through every enabled form control.
        await page.setViewportSize(viewports[0]);
        await page.reload();
        await expect(page.getByRole("region", { name: "Account summary" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Account security", exact: true })).toBeVisible();
        const skip = page.getByRole("link", { name: "Skip to content", exact: true });
        await page.keyboard.press("Tab");
        await expect(skip).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(main).toBeFocused();
        await expect(page).toHaveURL(`${BASE_URL}/profile`);

        let checkedControls = 0;
        for (let step = 0; step < 35; step++) {
          await page.keyboard.press("Tab");
          const inMain = await main.evaluate((element) => element.contains(document.activeElement));
          if (!inMain) break;
          checkedControls++;
          await expect.poll(async () => page.evaluate(() => {
            const focused = document.activeElement;
            const header = document.querySelector(".workspace-header");
            const nav = document.querySelector(".workspace-mobile-nav");
            if (!focused || !header || !nav) return false;
            const rect = focused.getBoundingClientRect();
            return rect.top >= header.getBoundingClientRect().bottom - 1
              && rect.bottom <= nav.getBoundingClientRect().top + 1;
          }), { message: `Visible mobile keyboard focus at step ${step + 1}` }).toBe(true);
        }
        expect(checkedControls).toBeGreaterThanOrEqual(10);
        expect(checkedControls).toBeLessThan(35);

        await page.setViewportSize(viewports[1]);
        const signOut = page.getByRole("button", { name: "Sign out", exact: true });
        await signOut.click();
        const dialog = page.getByRole("dialog", { name: "Sign out of FoodLoop?" });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
        await page.screenshot({
          path: testInfo.outputPath(`ui-quality-${rolePath}-logout-dialog-390.png`),
          animations: "disabled",
        });
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(signOut).toBeFocused();
        await expect(page).toHaveURL(`${BASE_URL}/profile`);
        await expect(page.getByRole("heading", { name: "My profile", level: 1 })).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await fixtures.cleanup();
    }
  });
}
