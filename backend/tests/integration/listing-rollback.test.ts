import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import {
  prisma,
  createListingFixtures,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

before(async () => {
  await fixtures.connect();
});

after(async () => {
  await fixtures.cleanup();
});

// ==========================================
// REUSABLE ROLLBACK FIXTURE
// ==========================================

async function seedReservation() {
  const donor = await fixtures.createAccount("DONOR");
  const receiver = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(
    donor,
    category.id,
  );

  const claim = await prisma.$transaction(async (tx) => {
    const now = new Date();

    const reserved = await tx.claim.create({
      data: {
        listingId: listing.id,
        receiverId: receiver.id,
        quantity: 15,
        status: "RESERVED",
        acknowledgedAt: now,
        reservedAt: now,
      },
    });

    await tx.pickupVerification.create({
      data: {
        claimId: reserved.id,
        codeHash: "a".repeat(64),
        expiresAt: new Date(now.getTime() + 1800000),
      },
    });

    await tx.foodListing.update({
      where: { id: listing.id },
      data: {
        availableQuantity: 25,
        reservedQuantity: 15,
      },
    });

    return reserved;
  });

  return {
    donor,
    receiver,
    listingId: listing.id as string,
    claimId: claim.id,
  };
}

async function snapshot(
  listingId: string,
  claimId: string,
) {
  return {
    listing: await prisma.foodListing.findUniqueOrThrow({
      where: { id: listingId },
    }),

    claim: await prisma.claim.findUniqueOrThrow({
      where: { id: claimId },
    }),

    verification: await prisma.pickupVerification.findFirstOrThrow({
      where: { claimId },
    }),

    listingAuditCount: await prisma.auditLog.count({
      where: { entityId: listingId },
    }),

    claimAuditCount: await prisma.auditLog.count({
      where: { entityId: claimId },
    }),
  };
}

// ==========================================
// PUBLICATION ROLLBACK
// ==========================================

test("M2-I101: rejected publication leaves no listing or idempotency record", async () => {
  const donor = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory(false);
  const key = randomUUID();

  const auditBefore = await prisma.auditLog.count({
    where: { actorId: donor.id },
  });

  const response = await fixtures
    .post(donor, "/listings", key)
    .send(fixtures.listingPayload(category.id));

  assert.ok(
    response.status === 400 ||
    response.status === 404 ||
    response.status === 409,
    JSON.stringify(response.body),
  );

  assert.equal(
    await prisma.foodListing.count({
      where: { donorId: donor.id },
    }),
    0,
  );

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: donor.id,
        requestKey: key,
      },
    }),
    0,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: { actorId: donor.id },
    }),
    auditBefore,
  );
});

// ==========================================
// QUANTITY UPDATE ROLLBACK
// ==========================================

test("M2-I102: rejected quantity reduction preserves all existing reservation state", async () => {
  const scenario = await seedReservation();
  const key = randomUUID();

  const beforeState = await snapshot(
    scenario.listingId,
    scenario.claimId,
  );

  await fixtures
    .patch(
      scenario.donor,
      `/listings/${scenario.listingId}`,
      key,
    )
    .send({ totalQuantity: 10 })
    .expect(409);

  const afterState = await snapshot(
    scenario.listingId,
    scenario.claimId,
  );

  assert.deepEqual(afterState, beforeState);

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: scenario.donor.id,
        requestKey: key,
      },
    }),
    0,
  );
});

// ==========================================
// CANCELLATION ROLLBACK
// ==========================================

test("M2-I103: inconsistent reservation inventory prevents partial cancellation", async () => {
  const scenario = await seedReservation();
  const key = randomUUID();

  // Deliberately introduce inconsistent fixture data.
  // The listing still satisfies its quantity equation,
  // but its reserved quantity differs from its claim.

  await prisma.foodListing.update({
    where: { id: scenario.listingId },
    data: {
      availableQuantity: 30,
      reservedQuantity: 10,
    },
  });

  const beforeState = await snapshot(
    scenario.listingId,
    scenario.claimId,
  );

  await fixtures
    .post(
      scenario.donor,
      `/listings/${scenario.listingId}/cancel`,
      key,
    )
    .send({})
    .expect(409);

  const afterState = await snapshot(
    scenario.listingId,
    scenario.claimId,
  );

  assert.deepEqual(afterState, beforeState);

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: scenario.donor.id,
        requestKey: key,
      },
    }),
    0,
  );
});

// ==========================================
// RECOVERY AFTER FAILED TRANSACTION
// ==========================================

test("M2-I104: failed cancellation can be retried after inventory reconciliation", async () => {
  const scenario = await seedReservation();
  const key = randomUUID();

  const endpoint =
    `/listings/${scenario.listingId}/cancel`;

  await prisma.foodListing.update({
    where: { id: scenario.listingId },
    data: {
      availableQuantity: 30,
      reservedQuantity: 10,
    },
  });

  await fixtures
    .post(scenario.donor, endpoint, key)
    .send({})
    .expect(409);

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: scenario.donor.id,
        requestKey: key,
      },
    }),
    0,
  );

  // Restore consistent inventory.

  await prisma.foodListing.update({
    where: { id: scenario.listingId },
    data: {
      availableQuantity: 25,
      reservedQuantity: 15,
    },
  });

  const response = await fixtures
    .post(scenario.donor, endpoint, key)
    .send({})
    .expect(200);

  const stored = await snapshot(
    scenario.listingId,
    scenario.claimId,
  );

  assert.equal(stored.listing.status, "CANCELLED");
  assert.equal(stored.listing.availableQuantity, 0);
  assert.equal(stored.listing.reservedQuantity, 0);
  assert.equal(stored.listing.unavailableQuantity, 40);

  assert.equal(stored.claim.status, "CANCELLED");
  assert.ok(stored.claim.cancelledAt);
  assert.ok(stored.verification.invalidatedAt);

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: scenario.listingId,
        action: "LISTING_CANCELLED",
      },
    }),
    1,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: scenario.claimId,
        action: "CLAIM_CANCELLED",
      },
    }),
    1,
  );

  const replay = await fixtures
    .post(scenario.donor, endpoint, key)
    .send({})
    .expect(200);

  assert.deepEqual(replay.body, response.body);

  assert.deepEqual(
    await snapshot(
      scenario.listingId,
      scenario.claimId,
    ),
    stored,
  );

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: scenario.donor.id,
        requestKey: key,
      },
    }),
    1,
  );
});
