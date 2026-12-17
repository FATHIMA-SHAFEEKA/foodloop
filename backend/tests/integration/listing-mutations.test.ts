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

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  otherDonor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");

  categoryId = (
    await fixtures.createCategory()
  ).id;
});

after(async () => {
  await fixtures.cleanup();
});

async function publish(): Promise<string> {
  const listing = await fixtures.publish(
    donor,
    categoryId,
  );

  return listing.id as string;
}

async function stored(id: string) {
  return prisma.foodListing.findUniqueOrThrow({
    where: { id },
  });
}

async function assertInventory(
  id: string,
  expected: {
    total: number;
    available: number;
    reserved: number;
    collected: number;
    unavailable: number;
  },
) {
  const listing = await stored(id);

  assert.equal(
    listing.totalQuantity,
    expected.total,
  );

  assert.equal(
    listing.availableQuantity,
    expected.available,
  );

  assert.equal(
    listing.reservedQuantity,
    expected.reserved,
  );

  assert.equal(
    listing.collectedQuantity,
    expected.collected,
  );

  assert.equal(
    listing.unavailableQuantity,
    expected.unavailable,
  );

  assert.equal(
    listing.totalQuantity,
    listing.availableQuantity +
      listing.reservedQuantity +
      listing.collectedQuantity +
      listing.unavailableQuantity,
  );

  return listing;
}

async function seedInventory(
  id: string,
  reserved: number,
  collected: number,
) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    let reservedClaimId: string | undefined;
    let collectedClaimId: string | undefined;

    if (reserved > 0) {
      const claim = await tx.claim.create({
        data: {
          listingId: id,
          receiverId: receiver.id,
          quantity: reserved,
          status: "RESERVED",
          acknowledgedAt: now,
          reservedAt: now,
        },
      });

      reservedClaimId = claim.id;

      await tx.pickupVerification.create({
        data: {
          claimId: claim.id,
          codeHash: "a".repeat(64),
          expiresAt: new Date(
            now.getTime() + 1800000,
          ),
        },
      });
    }

    if (collected > 0) {
      const claim = await tx.claim.create({
        data: {
          listingId: id,
          receiverId: receiver.id,
          quantity: collected,
          status: "COLLECTED",
          acknowledgedAt: now,
          reservedAt: now,
          collectedAt: now,
        },
      });

      collectedClaimId = claim.id;

      await tx.collection.create({
        data: {
          claimId: claim.id,
          confirmedBy: donor.id,
          quantity: collected,
          collectedAt: now,
        },
      });
    }

    await tx.foodListing.update({
      where: { id },
      data: {
        availableQuantity:
          40 - reserved - collected,
        reservedQuantity: reserved,
        collectedQuantity: collected,
      },
    });

    return {
      reservedClaimId,
      collectedClaimId,
    };
  });
}

function edit(
  id: string,
  key = randomUUID(),
) {
  return fixtures.patch(
    donor,
    `/listings/${id}`,
    key,
  );
}

function cancel(
  id: string,
  key = randomUUID(),
) {
  return fixtures.post(
    donor,
    `/listings/${id}/cancel`,
    key,
  ).send({});
}

// ==========================================
// EDITING AND INVENTORY
// ==========================================

test("M2-I051: owner can edit an eligible listing", async () => {
  const id = await publish();

  await edit(id)
    .send({
      title: "Updated simulated listing",
    })
    .expect(200);

  const listing = await stored(id);

  assert.equal(
    listing.title,
    "Updated simulated listing",
  );

  assert.equal(listing.status, "ACTIVE");
});

test("M2-I052: increasing total quantity increases availability", async () => {
  const id = await publish();

  await edit(id)
    .send({ totalQuantity: 50 })
    .expect(200);

  await assertInventory(id, {
    total: 50,
    available: 50,
    reserved: 0,
    collected: 0,
    unavailable: 0,
  });
});

test("M2-I053: quantity edit preserves reserved and collected portions", async () => {
  const id = await publish();

  await seedInventory(id, 15, 5);

  await edit(id)
    .send({ totalQuantity: 50 })
    .expect(200);

  await assertInventory(id, {
    total: 50,
    available: 30,
    reserved: 15,
    collected: 5,
    unavailable: 0,
  });
});

test("M2-I054: total cannot fall below reserved plus collected quantity", async () => {
  const id = await publish();

  await seedInventory(id, 15, 5);

  const before = await stored(id);

  await edit(id)
    .send({ totalQuantity: 19 })
    .expect(409);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

test("M2-I055: reducing total to collected quantity completes the listing", async () => {
  const id = await publish();

  await seedInventory(id, 0, 10);

  await edit(id)
    .send({ totalQuantity: 10 })
    .expect(200);

  const listing = await assertInventory(id, {
    total: 10,
    available: 0,
    reserved: 0,
    collected: 10,
    unavailable: 0,
  });

  assert.equal(listing.status, "COMPLETED");
  assert.ok(listing.completedAt);
});

// ==========================================
// RESTRICTED EDITING AND AUTHORIZATION
// ==========================================

test("M2-I056: private pickup address cannot change during active reservations", async () => {
  const id = await publish();

  await seedInventory(id, 10, 0);

  const before = await stored(id);

  await edit(id)
    .send({
      pickupAddress: "Changed simulated address",
    })
    .expect(409);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

test("M2-I057: another donor cannot edit an owned listing", async () => {
  const id = await publish();

  const before = await stored(id);

  await fixtures
    .patch(otherDonor, `/listings/${id}`)
    .send({ totalQuantity: 60 })
    .expect(404);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

test("M2-I058: receiver cannot edit a listing", async () => {
  const id = await publish();

  await fixtures
    .patch(receiver, `/listings/${id}`)
    .send({ totalQuantity: 60 })
    .expect(403);

  assert.equal(
    (await stored(id)).totalQuantity,
    40,
  );
});

test("M2-I059: elapsed listing cannot be edited", async () => {
  const id = await publish();

  const now = Date.now();

  await prisma.foodListing.update({
    where: { id },
    data: {
      createdAt: new Date(now - 7200000),
      pickupDeadline: new Date(now - 3600000),
    },
  });

  await edit(id)
    .send({ totalQuantity: 60 })
    .expect(409);

  assert.equal(
    (await stored(id)).totalQuantity,
    40,
  );
});

test("M2-I060: cancelled listing cannot be edited", async () => {
  const id = await publish();

  await cancel(id).expect(200);

  const before = await stored(id);

  await edit(id)
    .send({ totalQuantity: 60 })
    .expect(409);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

// ==========================================
// CANCELLATION AND INVENTORY
// ==========================================

test("M2-I061: owner can cancel an eligible listing", async () => {
  const id = await publish();

  await cancel(id).expect(200);

  const listing = await assertInventory(id, {
    total: 40,
    available: 0,
    reserved: 0,
    collected: 0,
    unavailable: 40,
  });

  assert.equal(listing.status, "CANCELLED");
  assert.ok(listing.cancelledAt);
});

test("M2-I062: cancellation transfers available and reserved portions to unavailable", async () => {
  const id = await publish();

  await seedInventory(id, 15, 5);

  await cancel(id).expect(200);

  await assertInventory(id, {
    total: 40,
    available: 0,
    reserved: 0,
    collected: 5,
    unavailable: 35,
  });
});

test("M2-I063: cancellation changes active claims to CANCELLED", async () => {
  const id = await publish();

  const { reservedClaimId } =
    await seedInventory(id, 15, 0);

  assert.ok(reservedClaimId);

  await cancel(id).expect(200);

  const claim = await prisma.claim.findUniqueOrThrow({
    where: { id: reservedClaimId },
  });

  assert.equal(claim.status, "CANCELLED");
  assert.ok(claim.cancelledAt);
  assert.equal(claim.quantity, 15);
});

test("M2-I064: cancellation invalidates pickup verification", async () => {
  const id = await publish();

  const { reservedClaimId } =
    await seedInventory(id, 15, 0);

  assert.ok(reservedClaimId);

  await cancel(id).expect(200);

  const verification =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: reservedClaimId },
    });

  assert.ok(verification.invalidatedAt);
  assert.equal(verification.codeCiphertext, null);
  assert.equal(
    verification.verificationExpiresAt,
    null,
  );
});

test("M2-I065: cancellation preserves completed claims and collections", async () => {
  const id = await publish();

  const { collectedClaimId } =
    await seedInventory(id, 15, 5);

  assert.ok(collectedClaimId);

  const beforeClaim =
    await prisma.claim.findUniqueOrThrow({
      where: { id: collectedClaimId },
    });

  const beforeCollection =
    await prisma.collection.findUniqueOrThrow({
      where: { claimId: collectedClaimId },
    });

  await cancel(id).expect(200);

  assert.deepEqual(
    await prisma.claim.findUniqueOrThrow({
      where: { id: collectedClaimId },
    }),
    beforeClaim,
  );

  assert.deepEqual(
    await prisma.collection.findUniqueOrThrow({
      where: { claimId: collectedClaimId },
    }),
    beforeCollection,
  );
});

// ==========================================
// LIFECYCLE AND IDEMPOTENCY
// ==========================================

test("M2-I066: completed listing cannot be edited or cancelled", async () => {
  const id = await publish();

  await seedInventory(id, 0, 10);

  await edit(id)
    .send({ totalQuantity: 10 })
    .expect(200);

  const before = await stored(id);

  await edit(id)
    .send({ totalQuantity: 20 })
    .expect(409);

  await cancel(id).expect(409);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

test("M2-I067: unauthorized cancellation is rejected", async () => {
  const id = await publish();

  const before = await stored(id);

  await fixtures
    .post(otherDonor, `/listings/${id}/cancel`)
    .send({})
    .expect(404);

  await fixtures
    .post(receiver, `/listings/${id}/cancel`)
    .send({})
    .expect(403);

  await api
    .post(`${API_ROOT}/listings/${id}/cancel`)
    .send({})
    .expect(401);

  assert.deepEqual(
    await stored(id),
    before,
  );
});

test("M2-I068: repeated edit key does not duplicate mutation or audit event", async () => {
  const id = await publish();

  const key = randomUUID();

  const first = await edit(id, key)
    .send({ totalQuantity: 50 })
    .expect(200);

  const replay = await edit(id, key)
    .send({ totalQuantity: 50 })
    .expect(200);

  assert.deepEqual(replay.body, first.body);

  assert.equal(
    (await stored(id)).totalQuantity,
    50,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: id,
        action: "LISTING_UPDATED",
      },
    }),
    1,
  );

  await edit(id, key)
    .send({ totalQuantity: 60 })
    .expect(409);
});

test("M2-I069: repeated cancellation key replays original result", async () => {
  const id = await publish();

  const key = randomUUID();

  const first = await cancel(id, key)
    .expect(200);

  const replay = await cancel(id, key)
    .expect(200);

  assert.deepEqual(replay.body, first.body);

  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityId: id,
        action: "LISTING_CANCELLED",
      },
    }),
    1,
  );

  await cancel(id).expect(409);
});

test("M2-I070: cancellation records correlated listing and claim audit events", async () => {
  const id = await publish();

  const { reservedClaimId } =
    await seedInventory(id, 15, 0);

  assert.ok(reservedClaimId);

  const response = await cancel(id)
    .expect(200);

  const requestId =
    response.headers["x-request-id"];

  assert.ok(requestId);

  const listingAudit =
    await prisma.auditLog.findFirst({
      where: {
        actorId: donor.id,
        entityId: id,
        action: "LISTING_CANCELLED",
      },
    });

  const claimAudit =
    await prisma.auditLog.findFirst({
      where: {
        actorId: donor.id,
        entityId: reservedClaimId,
        action: "CLAIM_CANCELLED",
      },
    });

  assert.ok(listingAudit);
  assert.ok(claimAudit);

  assert.equal(
    listingAudit.requestId,
    requestId,
  );

  assert.equal(
    claimAudit.requestId,
    requestId,
  );
});
