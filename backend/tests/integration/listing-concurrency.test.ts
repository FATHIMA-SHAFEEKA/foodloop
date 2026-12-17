import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import {
  prisma,
  createListingFixtures,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let categoryId: string;

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  categoryId = (await fixtures.createCategory()).id;
});

after(async () => {
  await fixtures.cleanup();
});

// ==========================================
// CONCURRENT PUBLICATION
// ==========================================

test("M2-I097: concurrent identical publication requests create only one listing", async () => {
  const account = await fixtures.createAccount("DONOR");
  const key = randomUUID();
  const payload = fixtures.listingPayload(categoryId);

  const responses = await Promise.all(
    Array.from({ length: 3 }, () =>
      fixtures
        .post(account, "/listings", key)
        .send(payload),
    ),
  );

  const firstResponse = responses[0];
  assert.ok(firstResponse);

  for (const response of responses) {
    assert.equal(
      response.status,
      201,
      JSON.stringify(response.body),
    );

    assert.deepEqual(
      response.body,
      firstResponse.body,
    );
  }

  const listingId = firstResponse.body.data.id;

  assert.ok(listingId);

  assert.equal(
    await prisma.foodListing.count({
      where: { donorId: account.id },
    }),
    1,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: listingId,
        action: "LISTING_PUBLISHED",
      },
    }),
    1,
  );

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: account.id,
        operation: "LISTING_PUBLISH",
        requestKey: key,
      },
    }),
    1,
  );
});

test("M2-I098: concurrent conflicting publication payloads commit only one request", async () => {
  const account = await fixtures.createAccount("DONOR");
  const key = randomUUID();
  const payload = fixtures.listingPayload(categoryId);

  const responses = await Promise.all([
    fixtures
      .post(account, "/listings", key)
      .send({
        ...payload,
        totalQuantity: 40,
      }),

    fixtures
      .post(account, "/listings", key)
      .send({
        ...payload,
        totalQuantity: 60,
      }),
  ]);

  assert.deepEqual(
    responses.map((response) => response.status)
      .sort((a, b) => a - b),
    [201, 409],
    JSON.stringify(responses.map((response) => response.body)),
  );

  const winner = responses.find(
    (response) => response.status === 201,
  );

  assert.ok(winner);

  const listings = await prisma.foodListing.findMany({
    where: { donorId: account.id },
  });

  assert.equal(listings.length, 1);

  const storedListing = listings[0];
  assert.ok(storedListing);
  assert.equal(storedListing.id, winner.body.data.id);

  assert.equal(
    storedListing.totalQuantity,
    winner.body.data.totalQuantity,
  );

  assert.equal(
    storedListing.availableQuantity,
    storedListing.totalQuantity,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: storedListing.id,
        action: "LISTING_PUBLISHED",
      },
    }),
    1,
  );
});

// ==========================================
// CONCURRENT QUANTITY UPDATES
// ==========================================

test("M2-I099: concurrent identical quantity updates commit only one mutation", async () => {
  const listing = await fixtures.publish(
    donor,
    categoryId,
  );

  const key = randomUUID();

  const responses = await Promise.all(
    Array.from({ length: 3 }, () =>
      fixtures
        .patch(donor, `/listings/${listing.id}`, key)
        .send({ totalQuantity: 60 }),
    ),
  );

  const firstResponse = responses[0];
  assert.ok(firstResponse);

  for (const response of responses) {
    assert.equal(
      response.status,
      200,
      JSON.stringify(response.body),
    );

    assert.deepEqual(
      response.body,
      firstResponse.body,
    );
  }

  const stored = await prisma.foodListing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  assert.equal(stored.totalQuantity, 60);
  assert.equal(stored.availableQuantity, 60);
  assert.equal(stored.reservedQuantity, 0);
  assert.equal(stored.collectedQuantity, 0);
  assert.equal(stored.unavailableQuantity, 0);

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: listing.id,
        action: "LISTING_UPDATED",
      },
    }),
    1,
  );
});

// ==========================================
// CONCURRENT CANCELLATION
// ==========================================

test("M2-I100: concurrent identical cancellation requests preserve inventory and audit consistency", async () => {
  const listing = await fixtures.publish(
    donor,
    categoryId,
  );

  const key = randomUUID();

  const responses = await Promise.all(
    Array.from({ length: 3 }, () =>
      fixtures
        .post(
          donor,
          `/listings/${listing.id}/cancel`,
          key,
        )
        .send({}),
    ),
  );

  const firstResponse = responses[0];
  assert.ok(firstResponse);

  for (const response of responses) {
    assert.equal(
      response.status,
      200,
      JSON.stringify(response.body),
    );

    assert.deepEqual(
      response.body,
      firstResponse.body,
    );
  }

  const stored = await prisma.foodListing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  assert.equal(stored.status, "CANCELLED");
  assert.equal(stored.totalQuantity, 40);
  assert.equal(stored.availableQuantity, 0);
  assert.equal(stored.reservedQuantity, 0);
  assert.equal(stored.collectedQuantity, 0);
  assert.equal(stored.unavailableQuantity, 40);
  assert.ok(stored.cancelledAt);

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: listing.id,
        action: "LISTING_CANCELLED",
      },
    }),
    1,
  );
});
