import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve, dirname, basename } from "node:path";
import { chromium, expect as playwrightExpect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import {
  assertDemoDatabaseIdentity,
  demoDirectory,
  demoOrigin,
  loadDemoEnvironment,
} from "./demo-environment.js";

const { accountPassword } = loadDemoEnvironment();
const { prisma, connectDatabase, disconnectDatabase } =
  await import("../src/database/prisma.js");
const expect = playwrightExpect.configure({ timeout: 20_000 });

const output = resolve(process.argv[2] ?? "");
assert.equal(dirname(output), resolve(demoDirectory));
assert.match(basename(output), /^visual-review-[0-9]{8}-[0-9]{6}$/);
const title = "Vegetable rice lunch packs";
const foodTitles = [
  title, "Seasonal fruit boxes", "Sealed pantry food packs",
  "Fresh bakery bread assortment", "Vegetable sandwich packs",
  "Assorted bakery pastries",
];

const sizes = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
] as const;
const results: Array<{ page: string; width: number; height: number; overflow: number }> = [];
let stage = "database identity";

async function preflight() {
  await connectDatabase();
  try {
    assertDemoDatabaseIdentity(await prisma.$queryRaw<Array<{
      databaseName: string; databaseUser: string; timezone: string;
    }>>`
      SELECT DATABASE() AS databaseName, CURRENT_USER() AS databaseUser,
        @@session.time_zone AS timezone
    `);
    const active = await prisma.foodListing.findMany({
      where: { status: "ACTIVE", pickupDeadline: { gt: new Date(Date.now() + 5 * 60_000) }, availableQuantity: { gt: 0 } },
      select: { title: true, images: { select: { id: true, altText: true } } },
    });
    if (active.length !== 6) {
      console.error("Expected six seeded active listings with at least five minutes remaining. Do not reset the database.");
      throw new Error("Demo listing deadline or inventory changed.");
    }
    for (const name of foodTitles) {
      const listing = active.find((item) => item.title === name);
      assert.ok(listing && listing.images.length === 1);
      assert.match(listing.images[0]!.altText ?? "", /^Illustrative photo/);
    }
    assert.equal(await prisma.user.count(), 4);
    assert.equal(await prisma.collection.count(), 1);
    console.log("PASS: Isolated populated demo verified.");
  } finally {
    await disconnectDatabase();
  }
}

async function go(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(demoOrigin + path);
  await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
}

async function login(page: Page, email: string, role: "donor" | "receiver") {
  await go(page, "/login", "Welcome back");
  await page.getByPlaceholder("you@example.com", { exact: true }).fill(email);
  await page.getByPlaceholder("Enter your password", { exact: true }).fill(accountPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${demoOrigin}/${role}/dashboard`);
}

async function logout(context: BrowserContext) {
  const csrf = await context.request.get(`${demoOrigin}/api/v1/auth/csrf-token`);
  if (csrf.status() === 401) return;
  assert.equal(csrf.status(), 200);
  const token: string = (await csrf.json()).data.csrfToken;
  assert.match(token, /^[a-f0-9]{64}$/);
  const result = await context.request.post(`${demoOrigin}/api/v1/auth/logout`, {
    headers: { Origin: demoOrigin, "X-CSRF-Token": token },
  });
  assert.equal(result.status(), 204);
}

async function capture(page: Page, name: string, expectedPhotos?: number) {
  stage = `capture: ${name}`;
  // Wait for nested data panels, not only the page title. This also prevents
  // screenshots of transient profile, claim and notification loading states.
  await expect(page.locator('main [role="status"]').filter({
    hasText: /^(Loading|Finding available food|Checking unread count)/,
  })).toHaveCount(0);
  if (expectedPhotos !== undefined) {
    await expect(page.getByRole("img", { name: /^Illustrative photo/ })).toHaveCount(expectedPhotos);
  }

  for (const viewport of sizes) {
    await page.setViewportSize(viewport);
    await page.evaluate(async () => {
      await document.fonts.ready;
      // Force lazy images to decode for the full-page review, without changing
      // production source files or the listing/image data.
      const images = Array.from(document.querySelectorAll<HTMLImageElement>("main img"));
      for (const img of images) img.loading = "eager";
      await Promise.all(images.map((img) => img.decode()));
      window.scrollTo(0, 0);
    });
    if (expectedPhotos !== undefined) {
      await expect(page.getByRole("img", { name: /^Illustrative photo/ })).toHaveCount(expectedPhotos);
    }
    // Codes remain concealed. No actual passwords are entered on screens
    // being captured; security labels and fictional profile fields are safe.
    await expect(page.locator(".reservation-code-digits")).toHaveCount(0);
    const dimensions = await page.evaluate(() => ({
      available: document.documentElement.clientWidth,
      rendered: document.documentElement.scrollWidth,
    }));
    const overflow = Math.max(0, dimensions.rendered - dimensions.available);
    results.push({ page: name, width: viewport.width, height: viewport.height, overflow });
    await page.screenshot({
      path: join(output, `${name}-${viewport.width}.png`),
      animations: "disabled", fullPage: true,
    });
    console.log(`${overflow > 1 ? "REVIEW" : "PASS"}: ${name} at ${viewport.width}px; overflow ${overflow}px.`);
  }
}

async function main() {
  await preflight();
  stage = "local demo proxy verification";
  const health = await fetch(`${demoOrigin}/api/v1/health`, { signal: AbortSignal.timeout(10_000) });
  assert.ok(health.ok, "Demo frontend or API is not running.");
  await mkdir(output);
  stage = "Chromium startup";
  const browser = await chromium.launch({ headless: true });
  try {
    const freshContext = () => browser.newContext({
      baseURL: demoOrigin, viewport: { ...sizes[0] }, reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const guest = await freshContext();
    try {
      const page = await guest.newPage();
      stage = "public landing";
      await go(page, "/", /Surplus food, shared before it expires\./);
      await capture(page, "01-public-home");
      stage = "public sign-in";
      await go(page, "/login", "Welcome back");
      await capture(page, "02-public-login");
      stage = "public registration";
      await go(page, "/register", "Create your account");
      await capture(page, "03-public-register");
    } finally {
      await guest.close();
    }

    const donor = await freshContext();
    try {
      const page = await donor.newPage();
      stage = "donor login";
      await login(page, "kitchen@foodloop.example.test", "donor");
      await expect(page.getByRole("heading", { name: "Your contribution matters.", exact: true })).toBeVisible();
      const metrics = page.getByRole("region", { name: "Donation statistics" });
      for (const [label, value] of [
        ["Active listings", "3"], ["Available portions", "58"],
        ["Reserved portions", "14"], ["Collected portions", "12"],
      ]) {
        await expect(metrics.getByText(label!, { exact: true }).locator("..").locator("dd")).toHaveText(value!);
      }
      await capture(page, "04-donor-dashboard");
      stage = "donor listings";
      await go(page, "/donor/listings", "My listings");
      const riceCard = page.getByRole("article", { name: title, exact: true });
      await expect(riceCard).toBeVisible();
      await expect(page.getByRole("article", { name: "Community kitchen meal boxes", exact: true })).toBeVisible();
      await capture(page, "05-donor-listings");
      stage = "donor listing detail";
      await riceCard.getByRole("link", { name: "View details", exact: true }).click();
      await expect(page.getByRole("heading", { name: title, level: 1, exact: true })).toBeVisible();
      await expect(page.getByText("8 portions", { exact: true })).toBeVisible();
      await capture(page, "06-donor-listing-detail", 1);
      stage = "donor publish form";
      await go(page, "/donor/listings/create", "Publish surplus food");
      await capture(page, "07-donor-publish");
      stage = "donor incoming claims";
      await go(page, "/donor/claims", "Incoming claims");
      await page.getByLabel("Select a food listing", { exact: true }).selectOption({
        label: `${title} - Colombo 05`,
      });
      await expect(page.getByText("8 portions", { exact: true })).toBeVisible();
      await capture(page, "08-donor-claims");
      stage = "donor profile";
      await go(page, "/profile", "My profile");
      await expect(page.getByRole("region", { name: "Account summary" }).getByText("Donor account")).toBeVisible();
      await capture(page, "09-donor-profile");
      stage = "donor notifications";
      await go(page, "/notifications", "Notifications");
      await expect(page.getByRole("article", { name: "New food reservation" }).first()).toBeVisible();
      await capture(page, "10-donor-notifications");
    } finally {
      try { await logout(donor); } finally { await donor.close(); }
    }

    const receiver = await freshContext();
    try {
      const page = await receiver.newPage();
      stage = "receiver login";
      await login(page, "receiver@foodloop.example.test", "receiver");
      await expect(page.getByRole("heading", { name: "Receiver dashboard", exact: true })).toBeVisible();
      const metrics = page.getByRole("region", { name: "Receiver statistics" });
      for (const [label, value] of [
        ["Available listings", "6"], ["Active reservations", "2"],
        ["Collected portions", "12"], ["Completed collections", "1"],
      ]) {
        await expect(metrics.getByText(label!, { exact: true }).locator("..").locator("dd")).toHaveText(value!);
      }
      await expect(page.getByRole("region", { name: "Recommended food" })
        .getByRole("img", { name: /^Illustrative photo/ }).first()).toBeVisible();
      await capture(page, "11-receiver-dashboard");
      stage = "receiver browse";
      await go(page, "/receiver/browse", "Browse food");
      await expect(page.getByText("6 listings found", { exact: true })).toBeVisible();
      for (const name of foodTitles) {
        await expect(page.getByRole("article", { name, exact: true })
          .getByRole("img", { name: /^Illustrative photo/ })).toBeVisible();
      }
      await capture(page, "12-receiver-browse", 6);
      stage = "receiver food detail";
      await page.getByRole("article", { name: "Seasonal fruit boxes", exact: true })
        .getByRole("link", { name: "View food details", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Seasonal fruit boxes", level: 1, exact: true })).toBeVisible();
      await capture(page, "13-receiver-food-detail", 1);
      stage = "receiver reservations";
      await go(page, "/receiver/claims", "My Reservations");
      await expect(page.getByRole("article", { name: title, exact: true })).toBeVisible();
      await expect(page.getByRole("article", { name: "Community kitchen meal boxes", exact: true })).toBeVisible();
      await capture(page, "14-receiver-reservations");
      stage = "receiver active reservation";
      await page.getByRole("article", { name: title, exact: true })
        .getByRole("link", { name: "View reservation", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Reservation details", level: 1, exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Show pickup information", exact: true })).toBeVisible();
      await capture(page, "15-receiver-active-reservation");
      stage = "receiver collection receipt";
      await go(page, "/receiver/claims", "My Reservations");
      await page.getByRole("article", { name: "Community kitchen meal boxes", exact: true })
        .getByRole("link", { name: "View reservation", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Collection receipt", exact: true })).toBeVisible();
      await capture(page, "16-receiver-collection-receipt");
      stage = "receiver profile";
      await go(page, "/profile", "My profile");
      await expect(page.getByRole("region", { name: "Account summary" }).getByText("Receiver account")).toBeVisible();
      await capture(page, "17-receiver-profile");
      stage = "receiver notifications";
      await go(page, "/notifications", "Notifications");
      await expect(page.getByRole("article", { name: "Reservation confirmed" }).first()).toBeVisible();
      await capture(page, "18-receiver-notifications");
    } finally {
      try { await logout(receiver); } finally { await receiver.close(); }
    }
  } finally {
    await browser.close();
  }
  stage = "review manifest";
  console.log("PASS: Donor and receiver visual-review sessions signed out.");
  assert.equal(results.length, 36);
  const overflow = results.filter((result) => result.overflow > 1);
  await writeFile(join(output, "visual-review.json"), JSON.stringify({
    captured: results.length, overflowFindings: overflow.length, screenshots: results,
    note: "Fictional local demo. Pickup codes concealed; no data mutations apart from temporary sessions.",
  }, null, 2) + "\n", { flag: "wx" });
  console.log(`PASS: ${results.length} populated screenshots captured. Horizontal overflow findings: ${overflow.length}.`);
}

try {
  await main();
} catch {
  console.error(`Visual review stopped at: ${stage}. No automatic reset was performed.`);
  process.exitCode = 1;
}
