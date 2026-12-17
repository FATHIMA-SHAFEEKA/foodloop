import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import {
  api,
  API_ROOT,
  prisma,
  createListingFixtures,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let otherDonor: TestAccount;
let receiver: TestAccount;

let categoryId: string;
let secondCategoryId: string;
let emptyCategoryId: string;

let riceId: string;
let breadId: string;
let fruitId: string;
let expiredId: string;
let cancelledId: string;
let completedId: string;
let reservedId: string;
let inactiveCategoryListingId: string;

type ListingItem = {
  id: string;
  title: string;
  categoryId: string;
  availableQuantity: number;
  pickupDeadline: string;
};

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  otherDonor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");

  const category = await fixtures.createCategory();
  const second = await fixtures.createCategory();
  const empty = await fixtures.createCategory();
  const laterInactive = await fixtures.createCategory();

  categoryId = category.id;
  secondCategoryId = second.id;
  emptyCategoryId = empty.id;

  const now = Date.now();

  const rice = await fixtures.publish(
    donor,
    categoryId,
    {
      title: `Rice ${fixtures.runId}`,
      totalQuantity: 40,
      dietaryType: "VEGETARIAN",
      publicLocation: "Colombo",
      pickupDeadline: new Date(
        now + 7200000,
      ).toISOString(),
    },
  );

  riceId = rice.id;

  const bread = await fixtures.publish(
    donor,
    categoryId,
    {
      title: `Bread ${fixtures.runId}`,
      totalQuantity: 20,
      dietaryType: "VEGAN",
      publicLocation: "Kandy",
      pickupDeadline: new Date(
        now + 3600000,
      ).toISOString(),
    },
  );

  breadId = bread.id;

  const fruit = await fixtures.publish(
    otherDonor,
    secondCategoryId,
    {
      title: `Fruit ${fixtures.runId}`,
      totalQuantity: 15,
      dietaryType: "VEGAN",
    },
  );

  fruitId = fruit.id;

  // Simulate an elapsed deadline without waiting.
  // Keep the database deadline > createdAt constraint valid.

  const expired = await fixtures.publish(
    donor,
    categoryId,
  );

  expiredId = expired.id;

  await prisma.foodListing.update({
    where: { id: expiredId },
    data: {
      createdAt: new Date(now - 7200000),
      pickupDeadline: new Date(now - 3600000),
    },
  });

  const cancelled = await fixtures.publish(
    donor,
    categoryId,
  );

  cancelledId = cancelled.id;

  await fixtures
    .post(donor, `/listings/${cancelledId}/cancel`)
    .send({})
    .expect(200);

  // Seed completed and fully reserved inventory states.
  // These are discovery fixtures, not claim workflow tests.

  const completed = await fixtures.publish(
    donor,
    categoryId,
  );

  completedId = completed.id;

  await prisma.foodListing.update({
    where: { id: completedId },
    data: {
      status: "COMPLETED",
      availableQuantity: 0,
      collectedQuantity: 40,
      completedAt: new Date(),
    },
  });

  const reserved = await fixtures.publish(
    donor,
    categoryId,
  );

  reservedId = reserved.id;

  await prisma.foodListing.update({
    where: { id: reservedId },
    data: {
      availableQuantity: 0,
      reservedQuantity: 40,
    },
  });

  const inactiveListing = await fixtures.publish(
    donor,
    laterInactive.id,
  );

  inactiveCategoryListingId = inactiveListing.id;

  await prisma.category.update({
    where: { id: laterInactive.id },
    data: { isActive: false },
  });
});

after(async () => {
  await fixtures.cleanup();
});

async function browse(query = "") {
  const response = await fixtures
    .get(receiver, `/listings${query}`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(Array.isArray(response.body.data));

  return response.body.data as ListingItem[];
}

async function categoryListings() {
  return browse(
    `?categoryId=${categoryId}&limit=100`,
  );
}

function contains(
  listings: ListingItem[],
  id: string,
) {
  return listings.some((listing) => listing.id === id);
}

// ==========================================
// DISCOVERY ELIGIBILITY
// ==========================================

test("M2-I026: active eligible listings appear in discovery", async () => {
  const listings = await categoryListings();

  assert.equal(contains(listings, riceId), true);
  assert.equal(contains(listings, breadId), true);
});

test("M2-I027: elapsed deadlines are excluded even when stored status is ACTIVE", async () => {
  const stored = await prisma.foodListing.findUniqueOrThrow({
    where: { id: expiredId },
  });

  assert.equal(stored.status, "ACTIVE");
  assert.ok(stored.pickupDeadline.getTime() < Date.now());

  const listings = await categoryListings();

  assert.equal(contains(listings, expiredId), false);
});

test("M2-I028: cancelled listings are excluded", async () => {
  const listings = await categoryListings();

  assert.equal(contains(listings, cancelledId), false);
});

test("M2-I029: completed listings are excluded", async () => {
  const listings = await categoryListings();

  assert.equal(contains(listings, completedId), false);
});

test("M2-I030: fully reserved listings are excluded", async () => {
  const listings = await categoryListings();

  assert.equal(contains(listings, reservedId), false);
});

test("M2-I031: listings under inactive categories are excluded", async () => {
  const stored = await prisma.foodListing.findUniqueOrThrow({
    where: { id: inactiveCategoryListingId },
  });

  const listings = await browse(
    `?categoryId=${stored.categoryId}`,
  );

  assert.equal(
    contains(listings, inactiveCategoryListingId),
    false,
  );
});

test("M2-I032: category with no eligible listings returns an empty array", async () => {
  const listings = await browse(
    `?categoryId=${emptyCategoryId}`,
  );

  assert.deepEqual(listings, []);
});

// ==========================================
// FILTERS, SORTING AND PAGINATION
// ==========================================

test("M2-I033: category filter returns only matching eligible listings", async () => {
  const listings = await categoryListings();

  assert.equal(listings.length, 2);

  assert.ok(
    listings.every(
      (listing) => listing.categoryId === categoryId,
    ),
  );

  assert.equal(contains(listings, fruitId), false);
});

test("M2-I034: removing category filter restores matching discovery results", async () => {
  const search = encodeURIComponent(fixtures.runId);

  const filtered = await browse(
    `?categoryId=${categoryId}&search=${search}&limit=100`,
  );

  const unfiltered = await browse(
    `?search=${search}&limit=100`,
  );

  assert.equal(contains(filtered, fruitId), false);
  assert.equal(contains(unfiltered, fruitId), true);
  assert.equal(contains(unfiltered, riceId), true);
  assert.equal(contains(unfiltered, breadId), true);
});

test("M2-I035: search filters by listing title", async () => {
  const search = encodeURIComponent(
    `Rice ${fixtures.runId}`,
  );

  const listings = await browse(
    `?categoryId=${categoryId}&search=${search}`,
  );

  assert.deepEqual(
    listings.map((listing) => listing.id),
    [riceId],
  );
});

test("M2-I036: dietary filter returns matching listings", async () => {
  const listings = await browse(
    `?categoryId=${categoryId}&dietaryType=VEGAN`,
  );

  assert.deepEqual(
    listings.map((listing) => listing.id),
    [breadId],
  );
});

test("M2-I037: location filter returns matching listings", async () => {
  const listings = await browse(
    `?categoryId=${categoryId}&location=Kandy`,
  );

  assert.deepEqual(
    listings.map((listing) => listing.id),
    [breadId],
  );
});

test("M2-I038: deadline sorting returns earliest deadline first", async () => {
  const listings = await browse(
    `?categoryId=${categoryId}&sort=deadline`,
  );

  assert.deepEqual(
    listings.map((listing) => listing.id),
    [breadId, riceId],
  );
});

test("M2-I039: quantity sorting returns highest availability first", async () => {
  const listings = await browse(
    `?categoryId=${categoryId}&sort=quantity`,
  );

  assert.deepEqual(
    listings.map((listing) => listing.id),
    [riceId, breadId],
  );
});

test("M2-I040: pagination returns distinct records and correct metadata", async () => {
  const query =
    `?categoryId=${categoryId}&sort=quantity&limit=1`;

  const first = await fixtures
    .get(receiver, `/listings${query}&page=1`)
    .expect(200);

  const second = await fixtures
    .get(receiver, `/listings${query}&page=2`)
    .expect(200);

  assert.equal(first.body.data.length, 1);
  assert.equal(second.body.data.length, 1);

  assert.equal(first.body.data[0].id, riceId);
  assert.equal(second.body.data[0].id, breadId);

  assert.equal(first.body.meta.page, 1);
  assert.equal(first.body.meta.limit, 1);
  assert.equal(first.body.meta.total, 2);
  assert.equal(first.body.meta.totalPages, 2);

  assert.equal(second.body.meta.page, 2);
});

// ==========================================
// LISTING DETAILS AND PRIVACY
// ==========================================

test("M2-I041: receiver can retrieve eligible listing details", async () => {
  const response = await fixtures
    .get(receiver, `/listings/${riceId}`)
    .expect(200);

  const listing = response.body.data;

  assert.equal(listing.id, riceId);
  assert.equal(listing.availableQuantity, 40);
  assert.equal(listing.publicLocation, "Colombo");

  assert.ok(listing.pickupDeadline);
  assert.ok(listing.allergenInformation);
  assert.ok(listing.storageInformation);
  assert.ok(listing.handlingInstructions);
});

test("M2-I042: receiver details exclude restricted pickup information", async () => {
  const response = await fixtures
    .get(receiver, `/listings/${riceId}`)
    .expect(200);

  for (const field of [
    "pickupAddress",
    "pickupInstructions",
    "latitude",
    "longitude",
  ]) {
    assert.equal(
      Object.hasOwn(response.body.data, field),
      false,
      `Restricted field exposed: ${field}`,
    );
  }
});

test("M2-I043: receiver cannot retrieve elapsed listing details", async () => {
  await fixtures
    .get(receiver, `/listings/${expiredId}`)
    .expect(404);
});

test("M2-I044: receiver cannot retrieve cancelled listing details", async () => {
  await fixtures
    .get(receiver, `/listings/${cancelledId}`)
    .expect(404);
});

test("M2-I045: receiver cannot retrieve fully reserved listing details", async () => {
  await fixtures
    .get(receiver, `/listings/${reservedId}`)
    .expect(404);
});

test("M2-I046: unknown listing returns not found", async () => {
  await fixtures
    .get(receiver, `/listings/${randomUUID()}`)
    .expect(404);
});

// ==========================================
// OWNERSHIP AND AUTHORIZATION
// ==========================================

test("M2-I047: owning donor can retrieve private listing details", async () => {
  const response = await fixtures
    .get(donor, `/listings/${riceId}`)
    .expect(200);

  assert.equal(response.body.data.id, riceId);
  assert.equal(response.body.data.donorId, donor.id);

  assert.equal(
    response.body.data.pickupAddress,
    "Private simulated pickup address",
  );

  assert.equal(response.body.data.totalQuantity, 40);
});

test("M2-I048: another donor cannot retrieve private listing details", async () => {
  await fixtures
    .get(otherDonor, `/listings/${riceId}`)
    .expect(404);
});

test("M2-I049: owner history supports lifecycle status filtering", async () => {
  const response = await fixtures
    .get(donor, "/donor/listings?status=CANCELLED")
    .expect(200);

  assert.ok(
    response.body.data.some(
      (listing: ListingItem) =>
        listing.id === cancelledId,
    ),
  );

  assert.ok(
    response.body.data.every(
      (listing: { status: string }) =>
        listing.status === "CANCELLED",
    ),
  );

  assert.equal(
    response.body.data.some(
      (listing: ListingItem) =>
        listing.id === riceId,
    ),
    false,
  );
});

test("M2-I050: protected discovery and ownership routes enforce access", async () => {
  await api
    .get(`${API_ROOT}/listings`)
    .expect(401);

  await api
    .get(`${API_ROOT}/listings/${riceId}`)
    .expect(401);

  await fixtures
    .get(donor, "/listings")
    .expect(403);

  await fixtures
    .get(receiver, "/donor/listings")
    .expect(403);
});
