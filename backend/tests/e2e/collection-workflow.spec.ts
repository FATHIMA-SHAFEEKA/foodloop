import { expect, test, type Page } from "@playwright/test";

import {
  createListingFixtures,
  prisma,
} from "../helpers/listing-test-fixtures.js";

const BASE_URL = "http://127.0.0.1:5517";

const FIXTURE_PASSWORD =
  "FoodLoop-M2-Fixture-Only-2026!";

async function signIn(
  page: Page,
  email: string,
  role: "donor" | "receiver",
) {
  await page.goto("/login");

  await page.getByPlaceholder(
    "you@example.com",
    { exact: true },
  ).fill(email);

  await page.getByPlaceholder(
    "Enter your password",
    { exact: true },
  ).fill(FIXTURE_PASSWORD);

  await page.getByRole("button", {
    name: "Sign in",
    exact: true,
  }).click();

  await expect(page).toHaveURL(
    `${BASE_URL}/${role}/dashboard`,
  );
}

async function fillListingField(
  page: Page,
  name: string,
  value: string,
) {
  await page.locator(
    `input[name="${name}"], textarea[name="${name}"]`,
  ).fill(value);
}

test("E2E-003: complete donor-to-receiver food collection workflow", async ({
  browser,
}) => {
  test.setTimeout(120_000);

  const fixtures = createListingFixtures();

  try {
    await fixtures.connect();

    const donor = await fixtures.createAccount("DONOR");
    const receiver = await fixtures.createAccount("RECEIVER");
    const category = await fixtures.createCategory();

    const title = `E2E simulated food ${fixtures.runId}`;

    const privateAddress = "Simulated E2E private pickup address";

    const deadline = new Date(
      Date.now() + 60 * 60 * 1000,
    ).toISOString().slice(0, 16);

    const donorContext = await browser.newContext({
      baseURL: BASE_URL,
      timezoneId: "UTC",
    });

    donorContext.setDefaultTimeout(15_000);
    donorContext.setDefaultNavigationTimeout(30_000);

    try {
      const receiverContext = await browser.newContext({
        baseURL: BASE_URL,
        timezoneId: "UTC",
      });

      receiverContext.setDefaultTimeout(15_000);
      receiverContext.setDefaultNavigationTimeout(30_000);

      try {
        const donorPage = await donorContext.newPage();
        const receiverPage = await receiverContext.newPage();

        // ==========================================
        // 1. INDEPENDENT BROWSER AUTHENTICATION
        // ==========================================

        await test.step("Authenticate donor and receiver", async () => {
          await signIn(
            donorPage,
            donor.email,
            "donor",
          );

          await signIn(
            receiverPage,
            receiver.email,
            "receiver",
          );
        });

        // ==========================================
        // 2. PUBLISH FOOD THROUGH THE DONOR UI
        // ==========================================

        const listingId = await test.step(
          "Donor publishes 10 portions",
          async () => {
            await donorPage.goto(
              "/donor/listings/create",
            );

            await expect(
              donorPage.getByRole("heading", {
                name: "Publish surplus food",
                exact: true,
              }),
            ).toBeVisible();

            await fillListingField(
              donorPage,
              "title",
              title,
            );

            await fillListingField(
              donorPage,
              "description",
              "Fictional food listing for browser verification.",
            );

            await donorPage.locator(
              'select[name="categoryId"]',
            ).selectOption(category.id);

            await donorPage.locator(
              'select[name="dietaryType"]',
            ).selectOption("VEGETARIAN");

            await fillListingField(
              donorPage,
              "totalQuantity",
              "10",
            );

            await fillListingField(
              donorPage,
              "allergenInformation",
              "Simulated allergen information.",
            );

            await fillListingField(
              donorPage,
              "storageInformation",
              "Simulated storage information.",
            );

            await fillListingField(
              donorPage,
              "handlingInstructions",
              "Simulated handling information.",
            );

            await fillListingField(
              donorPage,
              "pickupDeadline",
              deadline,
            );

            await fillListingField(
              donorPage,
              "publicLocation",
              "Colombo",
            );

            await fillListingField(
              donorPage,
              "pickupAddress",
              privateAddress,
            );

            await fillListingField(
              donorPage,
              "pickupInstructions",
              "Simulated collection instructions.",
            );

            await donorPage.getByRole("button", {
              name: "Publish food",
              exact: true,
            }).click();

            await expect(donorPage).toHaveURL(
              /\/donor\/listings\/[a-f0-9-]{36}$/,
            );

            await expect(
              donorPage.getByRole("heading", {
                name: title,
                exact: true,
              }),
            ).toBeVisible();

            const id = new URL(
              donorPage.url(),
            ).pathname.split("/").at(-1);

            if (!id) {
              throw new Error("Listing ID was not found.");
            }

            const listing = await prisma.foodListing.findUniqueOrThrow({
              where: { id },
            });

            expect(listing).toMatchObject({
              donorId: donor.id,
              totalQuantity: 10,
              availableQuantity: 10,
              reservedQuantity: 0,
              collectedQuantity: 0,
              unavailableQuantity: 0,
              status: "ACTIVE",
            });

            return id;
          },
        );

        // ==========================================
        // 3. RECEIVER DISCOVERY AND RESERVATION
        // ==========================================

        const claimId = await test.step(
          "Receiver discovers and reserves 3 portions",
          async () => {
            await receiverPage.goto(
              "/receiver/browse",
            );

            await receiverPage.getByPlaceholder(
              "e.g. Rice, bread, vegetables",
              { exact: true },
            ).fill(title);

            const searchResponse = receiverPage.waitForResponse(
              (response) => {
                const url = new URL(response.url());

                return (
                  url.pathname === "/api/v1/listings" &&
                  url.searchParams.get("search") === title &&
                  response.request().method() === "GET"
                );
              },
            );

            await receiverPage.getByRole("button", {
              name: "Search",
              exact: true,
            }).click();

            expect(
              (await searchResponse).status(),
            ).toBe(200);

            await expect(
              receiverPage.getByRole("heading", {
                name: title,
                exact: true,
              }),
            ).toBeVisible();

            const detailsLink = receiverPage.locator(
              `a[href="/receiver/browse/${listingId}"]`,
            );

            await expect(detailsLink).toBeVisible();
            await detailsLink.click();

            await expect(receiverPage).toHaveURL(
              `${BASE_URL}/receiver/browse/${listingId}`,
            );

            await expect(
              receiverPage.getByRole("heading", {
                name: title,
                exact: true,
              }),
            ).toBeVisible();

            await expect(
              receiverPage.getByText(
                privateAddress,
                { exact: true },
              ),
            ).toHaveCount(0);

            await receiverPage.getByLabel(
              "Number of portions",
              { exact: true },
            ).fill("3");

            await receiverPage.getByRole("checkbox", {
              name: /I have reviewed the food description/,
            }).check();

            await receiverPage.getByRole("button", {
              name: "Confirm reservation - 3 portions",
              exact: true,
            }).click();

            await expect(
              receiverPage.getByRole("heading", {
                name: "Reservation confirmed",
                exact: true,
              }),
            ).toBeVisible();

            await receiverPage.getByRole("link", {
              name: "View reservation",
              exact: true,
            }).click();

            await expect(receiverPage).toHaveURL(
              /\/receiver\/claims\/[a-f0-9-]{36}$/,
            );

            const id = new URL(
              receiverPage.url(),
            ).pathname.split("/").at(-1);

            if (!id) {
              throw new Error("Claim ID was not found.");
            }

            const claim = await prisma.claim.findUniqueOrThrow({
              where: { id },
            });

            expect(claim).toMatchObject({
              listingId,
              receiverId: receiver.id,
              quantity: 3,
              status: "RESERVED",
            });

            const listing = await prisma.foodListing.findUniqueOrThrow({
              where: { id: listingId },
            });

            expect(listing).toMatchObject({
              totalQuantity: 10,
              availableQuantity: 7,
              reservedQuantity: 3,
              collectedQuantity: 0,
              unavailableQuantity: 0,
            });

            return id;
          },
        );

        // ==========================================
        // 4. RECEIVER RETRIEVES PRIVATE PICKUP CODE
        // ==========================================

        const pickupCode = await test.step(
          "Receiver reveals private pickup information",
          async () => {
            await receiverPage.getByRole("button", {
              name: "Show pickup information",
              exact: true,
            }).click();

            await expect(
              receiverPage.getByText(
                privateAddress,
                { exact: true },
              ),
            ).toBeVisible();

            const codeNode = receiverPage.locator(
              '[aria-label^="Pickup code "]',
            );

            await expect(codeNode).toHaveAttribute(
              "aria-label",
              /^Pickup code (?:\d ){5}\d$/,
            );

            const label = await codeNode.getAttribute(
              "aria-label",
            );

            const code = (label ?? "")
              .replace(/\D/g, "");

            expect(code).toMatch(/^\d{6}$/);

            return code;
          },
        );

        // ==========================================
        // 5. DONOR VERIFIES AND CONFIRMS HANDOVER
        // ==========================================

        await test.step("Donor confirms collection", async () => {
          await donorPage.reload();

          await donorPage.getByRole("button", {
            name: "View reservation details",
            exact: true,
          }).click();

          await donorPage.getByRole("textbox", {
            name: "Six-digit pickup code",
            exact: true,
          }).fill(pickupCode);

          await donorPage.getByRole("button", {
            name: "Verify pickup code",
            exact: true,
          }).click();

          await expect(
            donorPage.getByRole("heading", {
              name: "Pickup code verified",
              exact: true,
            }),
          ).toBeVisible();

          await donorPage.getByRole("checkbox", {
            name: /I confirm that the receiver has collected/,
          }).check();

          await donorPage.getByRole("button", {
            name: "Confirm collection",
            exact: true,
          }).click();

          await expect(
            donorPage.getByRole("heading", {
              name: "Collection completed",
              exact: true,
            }),
          ).toBeVisible();

          const claim = await prisma.claim.findUniqueOrThrow({
            where: { id: claimId },
          });

          expect(claim.status).toBe("COLLECTED");

          const collection = await prisma.collection.findUniqueOrThrow({
            where: { claimId },
          });

          expect(collection).toMatchObject({
            quantity: 3,
            confirmedBy: donor.id,
          });

          const listing = await prisma.foodListing.findUniqueOrThrow({
            where: { id: listingId },
          });

          expect(listing).toMatchObject({
            totalQuantity: 10,
            availableQuantity: 7,
            reservedQuantity: 0,
            collectedQuantity: 3,
            unavailableQuantity: 0,
          });
        });

        // ==========================================
        // 6. RECEIPT AND IMPACT VERIFICATION
        // ==========================================

        await test.step(
          "Verify receiver receipt and personal impact",
          async () => {
            await receiverPage.reload();

            await expect(
              receiverPage.getByRole("heading", {
                name: "Collection receipt",
                exact: true,
              }),
            ).toBeVisible();

            await expect(
              receiverPage.getByRole("button", {
                name: "Show pickup information",
                exact: true,
              }),
            ).toHaveCount(0);

            await donorPage.goto(
              "/donor/dashboard",
            );

            const donorImpact = donorPage.getByText(
              "Portions redistributed",
              { exact: true },
            ).locator("..");

            await expect(
              donorImpact.getByText("3", {
                exact: true,
              }),
            ).toBeVisible();

            await receiverPage.goto(
              "/receiver/dashboard",
            );

            const receiverImpact = receiverPage.getByText(
              "Portions collected",
              { exact: true },
            ).locator("..");

            await expect(
              receiverImpact.getByText("3", {
                exact: true,
              }),
            ).toBeVisible();
          },
        );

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
