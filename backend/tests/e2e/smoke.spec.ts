import { expect, test } from "@playwright/test";

import {
  createListingFixtures,
} from "../helpers/listing-test-fixtures.js";

const BASE_URL = "http://127.0.0.1:5517";

const FIXTURE_PASSWORD =
  "FoodLoop-M2-Fixture-Only-2026!";

test("E2E-001: frontend proxy connects to the isolated API", async ({
  request,
}) => {
  const response = await request.get(
    "/api/v1/health",
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.status).toBe("ok");
});

test("E2E-002: donor and receiver authenticate in isolated browser contexts", async ({
  browser,
}) => {
  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();

    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");

    const donorContext = await browser.newContext({
      baseURL: BASE_URL,
    });

    donorContext.setDefaultTimeout(15_000);
    donorContext.setDefaultNavigationTimeout(30_000);

    try {
      const receiverContext = await browser.newContext({
        baseURL: BASE_URL,
      });

      receiverContext.setDefaultTimeout(15_000);
      receiverContext.setDefaultNavigationTimeout(30_000);

      try {
        const donorPage = await donorContext.newPage();
        const receiverPage = await receiverContext.newPage();

        await donorPage.goto("/login");

        await donorPage.getByPlaceholder("you@example.com", {
          exact: true,
        }).fill(donor.email);

        await donorPage.getByPlaceholder("Enter your password", {
          exact: true,
        }).fill(FIXTURE_PASSWORD);

        await donorPage.getByRole("button", {
          name: "Sign in",
          exact: true,
        }).click();

        await expect(donorPage).toHaveURL(
          /\/donor\/dashboard$/,
        );

        await receiverPage.goto("/login");

        await receiverPage.getByPlaceholder("you@example.com", {
          exact: true,
        }).fill(receiver.email);

        await receiverPage.getByPlaceholder("Enter your password", {
          exact: true,
        }).fill(FIXTURE_PASSWORD);

        await receiverPage.getByRole("button", {
          name: "Sign in",
          exact: true,
        }).click();

        await expect(receiverPage).toHaveURL(
          /\/receiver\/dashboard$/,
        );

        const donorCookies = await donorContext.cookies();
        const receiverCookies = await receiverContext.cookies();

        const donorSession = donorCookies.find(
          (cookie) => cookie.name === "foodloop_session",
        );

        const receiverSession = receiverCookies.find(
          (cookie) => cookie.name === "foodloop_session",
        );

        expect(donorSession).toBeDefined();
        expect(receiverSession).toBeDefined();

        expect(donorSession?.value).not.toBe(
          receiverSession?.value,
        );

        expect(donorSession?.httpOnly).toBe(true);
        expect(receiverSession?.httpOnly).toBe(true);

      } finally {
        await receiverContext.close();
      }

    } finally {
      await donorContext.close();
    }

  } finally {
    await fixtures.cleanup();
  }
});
