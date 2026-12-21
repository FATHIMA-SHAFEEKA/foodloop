import assert from "node:assert/strict";
import { before, after, test } from "node:test";

import {
  prisma,
  createListingFixtures,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

import {
  expireListing,
  findOverdueListings,
} from "../../src/modules/expiry/expiry.service.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let receiver: TestAccount;
let secondReceiver: TestAccount;
let categoryId: string;

const listingIds: string[] = [];
const claimIds: string[] = [];

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");
  secondReceiver = await fixtures.createAccount("RECEIVER");

  categoryId = (await fixtures.createCategory()).id;
});

after(async () => {
  try {
    await prisma.auditLog.deleteMany({
      where: {
        actorId: null,
        entityId: {
          in: [...listingIds, ...claimIds],
        },
      },
    });
  } finally {
    await fixtures.cleanup();
  }
});

async function publish(): Promise<string> {
  const listing = await fixtures.publish(
    donor,
    categoryId,
  );

  const id = listing.id as string;

  listingIds.push(id);

  return id;
}

async function makeOverdue(id: string) {
  const now = Date.now();

  await prisma.foodListing.update({
    where: { id },
    data: {
      createdAt: new Date(now - 7200000),
      preparedAt: new Date(now - 5400000),
      packagedAt: new Date(now - 3600000),
      pickupDeadline: new Date(now - 60000),
    },
  });
}

async function stored(id: string) {
  return prisma.foodListing.findUniqueOrThrow({
    where: { id },
  });
}

async function seedReserved(
  listingId: string,
  quantity: number,
  account = receiver,
) {
  const claim = await prisma.$transaction(async (tx) => {
    const now = new Date();

    const created = await tx.claim.create({
      data: {
        listingId,
        receiverId: account.id,
        quantity,
        status: "RESERVED",
        acknowledgedAt: now,
        reservedAt: now,
      },
    });

    await tx.pickupVerification.create({
      data: {
        claimId: created.id,
        codeHash: "a".repeat(64),
        codeCiphertext: new Uint8Array(34),
        keyVersion: "v1",
        expiresAt: new Date(Date.now() + 3600000),
      },
    });

    await tx.foodListing.update({
      where: { id: listingId },
      data: {
        availableQuantity: {
          decrement: quantity,
        },
        reservedQuantity: {
          increment: quantity,
        },
      },
    });

    return created;
  });

  claimIds.push(claim.id);

  return claim;
}

test("M4-I001: future listing remains active", async () => {
  const id = await publish();

  const original = await stored(id);

  const result = await expireListing(id);

  assert.equal(result.expired, false);
  assert.deepEqual(await stored(id), original);
});

test("M4-I002: overdue listing becomes expired", async () => {
  const id = await publish();

  await makeOverdue(id);

  const result = await expireListing(id);

  assert.equal(result.expired, true);

  const listing = await stored(id);

  assert.equal(listing.status, "EXPIRED");
  assert.ok(listing.expiredAt);
});

test("M4-I003: unclaimed inventory becomes unavailable", async () => {
  const id = await publish();

  await makeOverdue(id);
  await expireListing(id);

  const listing = await stored(id);

  assert.equal(listing.availableQuantity, 0);
  assert.equal(listing.reservedQuantity, 0);
  assert.equal(listing.unavailableQuantity, 40);
  assert.equal(listing.totalQuantity, 40);
});

test("M4-I004: active reservations expire", async () => {
  const id = await publish();

  const claim = await seedReserved(id, 10);

  await makeOverdue(id);

  const result = await expireListing(id);

  assert.equal(result.expiredClaims, 1);

  const updated = await prisma.claim.findUniqueOrThrow({
    where: { id: claim.id },
  });

  assert.equal(updated.status, "EXPIRED");
  assert.ok(updated.expiredAt);
});

test("M4-I005: multiple reservations expire together", async () => {
  const id = await publish();

  await seedReserved(id, 10);
  await seedReserved(id, 15, secondReceiver);

  await makeOverdue(id);

  const result = await expireListing(id);

  assert.equal(result.expiredClaims, 2);

  const active = await prisma.claim.count({
    where: {
      listingId: id,
      status: "RESERVED",
    },
  });

  assert.equal(active, 0);

  const listing = await stored(id);

  assert.equal(listing.unavailableQuantity, 40);
  assert.equal(listing.reservedQuantity, 0);
});

test("M4-I006: expiry invalidates pickup credentials", async () => {
  const id = await publish();

  const claim = await seedReserved(id, 5);

  await makeOverdue(id);
  await expireListing(id);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.ok(credential.invalidatedAt);
  assert.equal(credential.codeCiphertext, null);
  assert.equal(credential.verificationExpiresAt, null);
});

test("M4-I007: repeated expiry is idempotent", async () => {
  const id = await publish();

  await makeOverdue(id);

  const first = await expireListing(id);
  const original = await stored(id);

  const second = await expireListing(id);

  assert.equal(first.expired, true);
  assert.equal(second.expired, false);

  assert.deepEqual(await stored(id), original);
});

test("M4-I008: concurrent expiry processes listing once", async () => {
  const id = await publish();

  await seedReserved(id, 10);
  await makeOverdue(id);

  const results = await Promise.all([
    expireListing(id),
    expireListing(id),
    expireListing(id),
  ]);

  assert.equal(
    results.filter((result) => result.expired).length,
    1,
  );

  const listing = await stored(id);

  assert.equal(listing.unavailableQuantity, 40);
  assert.equal(listing.reservedQuantity, 0);
});

test("M4-I009: expiry creates system audit records", async () => {
  const id = await publish();

  const claim = await seedReserved(id, 5);

  await makeOverdue(id);
  await expireListing(id);

  const listingAudit = await prisma.auditLog.count({
    where: {
      actorId: null,
      entityId: id,
      action: "LISTING_EXPIRED",
    },
  });

  const claimAudit = await prisma.auditLog.count({
    where: {
      actorId: null,
      entityId: claim.id,
      action: "CLAIM_EXPIRED",
    },
  });

  assert.equal(listingAudit, 1);
  assert.equal(claimAudit, 1);
});

test("M4-I010: completed collections are preserved", async () => {
  const id = await publish();

  const now = new Date();

  const collected = await prisma.$transaction(
    async (tx) => {
      const claim = await tx.claim.create({
        data: {
          listingId: id,
          receiverId: receiver.id,
          quantity: 5,
          status: "COLLECTED",
          acknowledgedAt: now,
          reservedAt: now,
          collectedAt: now,
        },
      });

      const collection = await tx.collection.create({
        data: {
          claimId: claim.id,
          confirmedBy: donor.id,
          quantity: 5,
          collectedAt: now,
        },
      });

      await tx.foodListing.update({
        where: { id },
        data: {
          availableQuantity: 35,
          collectedQuantity: 5,
        },
      });

      return { claim, collection };
    },
  );

  claimIds.push(collected.claim.id);

  await seedReserved(id, 10, secondReceiver);

  await makeOverdue(id);
  await expireListing(id);

  const listing = await stored(id);

  assert.equal(listing.collectedQuantity, 5);
  assert.equal(listing.unavailableQuantity, 35);
  assert.equal(listing.reservedQuantity, 0);

  const claim = await prisma.claim.findUniqueOrThrow({
    where: { id: collected.claim.id },
  });

  assert.equal(claim.status, "COLLECTED");

  const receipt =
    await prisma.collection.findUniqueOrThrow({
      where: { id: collected.collection.id },
    });

  assert.deepEqual(receipt, collected.collection);
});

test("M4-I011: inconsistent inventory prevents partial expiry", async () => {
  const id = await publish();

  const claim = await seedReserved(id, 5);

  await prisma.foodListing.update({
    where: { id },
    data: {
      availableQuantity: 30,
      reservedQuantity: 10,
    },
  });

  await makeOverdue(id);

  const original = await stored(id);

  await assert.rejects(() => expireListing(id));

  assert.deepEqual(await stored(id), original);

  const updated = await prisma.claim.findUniqueOrThrow({
    where: { id: claim.id },
  });

  assert.equal(updated.status, "RESERVED");
  assert.equal(updated.expiredAt, null);
});

test("M4-I012: overdue discovery excludes future and terminal listings", async () => {
  const future = await publish();
  const overdue = await publish();
  const terminal = await publish();

  await makeOverdue(overdue);
  await makeOverdue(terminal);
  await expireListing(terminal);

  const results = await findOverdueListings(100);

  assert.ok(results.includes(overdue));
  assert.ok(!results.includes(future));
  assert.ok(!results.includes(terminal));

  await assert.rejects(
    () => findOverdueListings(0),
    RangeError,
  );

  await assert.rejects(
    () => findOverdueListings(101),
    RangeError,
  );
});
