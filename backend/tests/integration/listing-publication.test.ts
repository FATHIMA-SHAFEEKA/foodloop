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
let receiver: TestAccount;
let otherDonor: TestAccount;

let categoryId: string;
let inactiveCategoryId: string;

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");
  otherDonor = await fixtures.createAccount("DONOR");

  const active = await fixtures.createCategory(true);
  const inactive = await fixtures.createCategory(false);

  categoryId = active.id;
  inactiveCategoryId = inactive.id;
});

after(async () => {
  await fixtures.cleanup();
});

async function listingCount() {
  return prisma.foodListing.count({
    where: { donorId: donor.id },
  });
}

async function expectRejectedPublication(
  overrides: Record<string, unknown>,
  status = 400,
) {
  const beforeCount = await listingCount();

  await fixtures
    .post(donor, "/listings")
    .send({
      ...fixtures.listingPayload(categoryId),
      ...overrides,
    })
    .expect(status);

  assert.equal(
    await listingCount(),
    beforeCount,
    "Rejected publication must not create a listing.",
  );
}

// ==========================================
// CATEGORY ENDPOINT
// ==========================================

test("M2-I006: donor can retrieve active categories", async () => {
  const response = await fixtures
    .get(donor, "/categories")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(Array.isArray(response.body.data));

  assert.ok(
    response.body.data.some(
      (category: { id: string }) =>
        category.id === categoryId,
    ),
  );
});

test("M2-I007: receiver can retrieve active categories", async () => {
  const response = await fixtures
    .get(receiver, "/categories")
    .expect(200);

  assert.ok(
    response.body.data.some(
      (category: { id: string }) =>
        category.id === categoryId,
    ),
  );
});

test("M2-I008: inactive categories are excluded", async () => {
  const response = await fixtures
    .get(donor, "/categories")
    .expect(200);

  assert.equal(
    response.body.data.some(
      (category: { id: string }) =>
        category.id === inactiveCategoryId,
    ),
    false,
  );
});

test("M2-I009: guest cannot retrieve protected categories", async () => {
  await api
    .get(`${API_ROOT}/categories`)
    .expect(401);
});

// ==========================================
// SUCCESSFUL PUBLICATION
// ==========================================

test("M2-I010: donor can publish a valid active listing", async () => {
  const result = await fixtures.publish(
    donor,
    categoryId,
  );

  assert.equal(result.status, "ACTIVE");

  const stored =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: result.id },
    });

  assert.equal(stored.status, "ACTIVE");
  assert.equal(stored.donorId, donor.id);
  assert.equal(stored.categoryId, categoryId);
});

test("M2-I011: publication initializes all inventory counters", async () => {
  const result = await fixtures.publish(
    donor,
    categoryId,
    { totalQuantity: 40 },
  );

  const stored =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: result.id },
    });

  assert.equal(stored.totalQuantity, 40);
  assert.equal(stored.availableQuantity, 40);
  assert.equal(stored.reservedQuantity, 0);
  assert.equal(stored.collectedQuantity, 0);
  assert.equal(stored.unavailableQuantity, 0);

  assert.equal(
    stored.totalQuantity,
    stored.availableQuantity +
      stored.reservedQuantity +
      stored.collectedQuantity +
      stored.unavailableQuantity,
  );
});

test("M2-I012: publication persists private pickup information", async () => {
  const payload = fixtures.listingPayload(categoryId);

  const result = await fixtures.publish(
    donor,
    categoryId,
    payload,
  );

  const stored =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: result.id },
    });

  assert.equal(
    stored.pickupAddress,
    payload.pickupAddress,
  );

  assert.equal(
    stored.pickupInstructions,
    payload.pickupInstructions,
  );

  assert.equal(
    stored.publicLocation,
    payload.publicLocation,
  );
});

test("M2-I013: publication persists food information and deadline", async () => {
  const payload = fixtures.listingPayload(categoryId);

  const result = await fixtures.publish(
    donor,
    categoryId,
    payload,
  );

  const stored =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: result.id },
    });

  assert.equal(stored.title, payload.title);
  assert.equal(stored.description, payload.description);
  assert.equal(stored.dietaryType, payload.dietaryType);

  assert.equal(
    stored.allergenInformation,
    payload.allergenInformation,
  );

  assert.equal(
    stored.storageInformation,
    payload.storageInformation,
  );

  assert.equal(
    stored.handlingInstructions,
    payload.handlingInstructions,
  );

  assert.equal(
    stored.pickupDeadline.toISOString(),
    payload.pickupDeadline,
  );
});

// ==========================================
// VALIDATION AND AUTHORIZATION
// ==========================================

test("M2-I014: invalid quantity does not create a listing", async () => {
  for (const totalQuantity of [0, -1, 1.5]) {
    await expectRejectedPublication({
      totalQuantity,
    });
  }
});

test("M2-I015: missing mandatory food information is rejected", async () => {
  await expectRejectedPublication({
    allergenInformation: undefined,
  });
});

test("M2-I016: past pickup deadline does not create a listing", async () => {
  await expectRejectedPublication({
    pickupDeadline: new Date(
      Date.now() - 3600000,
    ).toISOString(),
  });
});

test("M2-I017: inactive category cannot be used for publication", async () => {
  await expectRejectedPublication({
    categoryId: inactiveCategoryId,
  });
});

test("M2-I018: receiver cannot publish food listings", async () => {
  const beforeCount = await prisma.foodListing.count({
    where: { donorId: receiver.id },
  });

  await fixtures
    .post(receiver, "/listings")
    .send(fixtures.listingPayload(categoryId))
    .expect(403);

  assert.equal(
    await prisma.foodListing.count({
      where: { donorId: receiver.id },
    }),
    beforeCount,
  );
});

test("M2-I019: guest cannot publish food listings", async () => {
  const beforeCount = await listingCount();

  await api
    .post(`${API_ROOT}/listings`)
    .set("Idempotency-Key", randomUUID())
    .send(fixtures.listingPayload(categoryId))
    .expect(401);

  assert.equal(
    await listingCount(),
    beforeCount,
  );
});

test("M2-I020: invalid CSRF token prevents publication", async () => {
  const beforeCount = await listingCount();

  await fixtures
    .post(donor, "/listings")
    .set("X-CSRF-Token", "invalid-token")
    .send(fixtures.listingPayload(categoryId))
    .expect(403);

  assert.equal(
    await listingCount(),
    beforeCount,
  );
});

// ==========================================
// AUDIT AND IDEMPOTENCY
// ==========================================

test("M2-I021: publication creates a correlated audit event", async () => {
  const response = await fixtures
    .post(donor, "/listings")
    .send(fixtures.listingPayload(categoryId))
    .expect(201);

  const listingId = response.body.data.id as string;

  const audit = await prisma.auditLog.findFirst({
    where: {
      actorId: donor.id,
      entityId: listingId,
      action: "LISTING_PUBLISHED",
    },
  });

  assert.ok(audit);
  assert.equal(audit.entityType, "FOOD_LISTING");
  assert.ok(audit.requestId);

  assert.equal(
    audit.requestId,
    response.headers["x-request-id"],
  );
});

test("M2-I022: repeated publication key returns the same listing", async () => {
  const key = randomUUID();
  const payload = fixtures.listingPayload(categoryId);
  const beforeCount = await listingCount();

  const first = await fixtures
    .post(donor, "/listings", key)
    .send(payload)
    .expect(201);

  const replay = await fixtures
    .post(donor, "/listings", key)
    .send(payload)
    .expect(201);

  assert.deepEqual(replay.body, first.body);

  assert.equal(
    await listingCount(),
    beforeCount + 1,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        actorId: donor.id,
        entityId: first.body.data.id,
        action: "LISTING_PUBLISHED",
      },
    }),
    1,
  );

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: donor.id,
        operation: "LISTING_PUBLISH",
        requestKey: key,
      },
    }),
    1,
  );
});

test("M2-I023: same key with changed payload returns conflict", async () => {
  const key = randomUUID();
  const payload = fixtures.listingPayload(categoryId);
  const beforeCount = await listingCount();

  await fixtures
    .post(donor, "/listings", key)
    .send(payload)
    .expect(201);

  await fixtures
    .post(donor, "/listings", key)
    .send({
      ...payload,
      totalQuantity: 50,
    })
    .expect(409);

  assert.equal(
    await listingCount(),
    beforeCount + 1,
  );
});

// ==========================================
// DISCOVERY AND OWNERSHIP
// ==========================================

test("M2-I024: newly published listing is discoverable by receiver", async () => {
  const result = await fixtures.publish(
    donor,
    categoryId,
  );

  const response = await fixtures
    .get(
      receiver,
      `/listings?categoryId=${categoryId}&limit=100`,
    )
    .expect(200);

  assert.ok(Array.isArray(response.body.data));

  const listing = response.body.data.find(
    (item: { id: string }) =>
      item.id === result.id,
  );

  assert.ok(listing);
  assert.equal(listing.availableQuantity, 40);
  assert.equal(listing.availabilityStatus, "AVAILABLE");
  assert.equal(listing.categoryId, categoryId);

  assert.equal(
    Object.hasOwn(listing, "pickupAddress"),
    false,
  );

  assert.equal(
    Object.hasOwn(listing, "pickupInstructions"),
    false,
  );
});

test("M2-I025: published listing appears only in owning donor history", async () => {
  const result = await fixtures.publish(
    donor,
    categoryId,
  );

  const ownerResponse = await fixtures
    .get(donor, "/donor/listings?limit=100")
    .expect(200);

  const otherResponse = await fixtures
    .get(otherDonor, "/donor/listings?limit=100")
    .expect(200);

  assert.ok(
    ownerResponse.body.data.some(
      (listing: { id: string }) =>
        listing.id === result.id,
    ),
  );

  assert.equal(
    otherResponse.body.data.some(
      (listing: { id: string }) =>
        listing.id === result.id,
    ),
    false,
  );
});
