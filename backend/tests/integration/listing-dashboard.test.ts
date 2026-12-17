import assert from "node:assert/strict";
import { before, after, test } from "node:test";

import {
  api,
  API_ROOT,
  createListingFixtures,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let receiver: TestAccount;

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");
});

after(async () => {
  await fixtures.cleanup();
});

// ==========================================
// DONOR DASHBOARD ACCESS
// ==========================================

test("M2-I071: guest cannot access donor dashboard", async () => {
  await api
    .get(`${API_ROOT}/donor/dashboard`)
    .expect(401);
});

test("M2-I072: receiver cannot access donor dashboard", async () => {
  await fixtures
    .get(receiver, "/donor/dashboard")
    .expect(403);
});

test("M2-I073: donor can access dashboard without existing listings", async () => {
  const response = await fixtures
    .get(donor, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(response.body.data);
  assert.equal(typeof response.body.data, "object");
});

// ==========================================
// RECEIVER DASHBOARD ACCESS
// ==========================================

test("M2-I074: guest cannot access receiver dashboard", async () => {
  await api
    .get(`${API_ROOT}/receiver/dashboard`)
    .expect(401);
});

test("M2-I075: donor cannot access receiver dashboard", async () => {
  await fixtures
    .get(donor, "/receiver/dashboard")
    .expect(403);
});

test("M2-I076: receiver can access dashboard without existing claims", async () => {
  const response = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(response.body.data);
  assert.equal(typeof response.body.data, "object");
});


// ==========================================
// DONOR DASHBOARD BUSINESS LOGIC
// ==========================================

test("M2-I077: new donor dashboard has zero inventory and collections", async () => {
  const account = await fixtures.createAccount("DONOR");

  const response = await fixtures
    .get(account, "/donor/dashboard")
    .expect(200);

  assert.deepEqual(response.body.data.summary, {
    activeListings: 0,
    availablePortions: 0,
    reservedPortions: 0,
    collectedPortions: 0,
    completedCollections: 0,
  });

  assert.deepEqual(response.body.data.recentListings, []);
  assert.deepEqual(response.body.data.upcomingClaims, []);
});

test("M2-I078: donor dashboard counts active owned listings", async () => {
  const account = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory();

  await fixtures.publish(account, category.id);
  await fixtures.publish(account, category.id);

  const response = await fixtures
    .get(account, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.activeListings, 2);
  assert.equal(response.body.data.summary.availablePortions, 80);
  assert.equal(response.body.data.summary.reservedPortions, 0);
});

test("M2-I079: donor dashboard excludes another donor inventory", async () => {
  const owner = await fixtures.createAccount("DONOR");
  const other = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory();

  const owned = await fixtures.publish(owner, category.id);
  const foreign = await fixtures.publish(other, category.id);

  const response = await fixtures
    .get(owner, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.activeListings, 1);
  assert.equal(response.body.data.summary.availablePortions, 40);

  const ids = response.body.data.recentListings.map(
    (item: { id: string }) => item.id,
  );

  assert.ok(ids.includes(owned.id));
  assert.ok(!ids.includes(foreign.id));
});

test("M2-I080: donor dashboard limits recent listings to five", async () => {
  const account = await fixtures.createAccount("DONOR");
  const other = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory();

  const ownedIds: string[] = [];

  for (let index = 0; index < 6; index++) {
    const listing = await fixtures.publish(account, category.id);
    ownedIds.push(listing.id);
  }

  await fixtures.publish(other, category.id);

  const response = await fixtures
    .get(account, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.activeListings, 6);
  assert.equal(response.body.data.summary.availablePortions, 240);
  assert.equal(response.body.data.recentListings.length, 5);

  for (const item of response.body.data.recentListings) {
    assert.ok(ownedIds.includes(item.id));
  }
});

test("M2-I081: new receiver dashboard has zero personal claim history", async () => {
  const account = await fixtures.createAccount("RECEIVER");

  const response = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.activeReservations, 0);
  assert.equal(response.body.data.summary.collectedPortions, 0);
  assert.equal(response.body.data.summary.completedCollections, 0);
  assert.deepEqual(response.body.data.upcomingClaims, []);
  assert.ok(Array.isArray(response.body.data.recommendedListings));
});

test("M2-I082: receiver dashboard recommendations exclude private pickup fields", async () => {
  const response = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  const listings = response.body.data.recommendedListings;

  assert.ok(Array.isArray(listings));
  assert.ok(listings.length > 0);
  assert.ok(listings.length <= 5);

  for (const listing of listings) {
    assert.ok(listing.availableQuantity > 0);
    assert.ok(Date.parse(listing.pickupDeadline) > Date.now());

    for (const field of [
      "pickupAddress",
      "pickupInstructions",
      "latitude",
      "longitude",
      "passwordHash",
      "pickupCode",
    ]) {
      assert.equal(Object.hasOwn(listing, field), false);
    }
  }
});


// ==========================================
// DASHBOARD RESERVATION AND COLLECTION FIXTURES
// ==========================================

async function seedDashboardScenario() {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const owner = await fixtures.createAccount("DONOR");
  const reservingReceiver = await fixtures.createAccount("RECEIVER");
  const collectingReceiver = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(owner, category.id);
  const listingId = listing.id as string;

  const claims = await prisma.$transaction(async (tx) => {
    const now = new Date();

    const reserved = await tx.claim.create({
      data: {
        listingId,
        receiverId: reservingReceiver.id,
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

    const collected = await tx.claim.create({
      data: {
        listingId,
        receiverId: collectingReceiver.id,
        quantity: 10,
        status: "COLLECTED",
        acknowledgedAt: now,
        reservedAt: now,
        collectedAt: now,
      },
    });

    await tx.collection.create({
      data: {
        claimId: collected.id,
        confirmedBy: owner.id,
        quantity: 10,
        collectedAt: now,
      },
    });

    await tx.foodListing.update({
      where: { id: listingId },
      data: {
        availableQuantity: 15,
        reservedQuantity: 15,
        collectedQuantity: 10,
      },
    });

    return {
      reservedClaimId: reserved.id,
      collectedClaimId: collected.id,
    };
  });

  return {
    owner,
    reservingReceiver,
    collectingReceiver,
    listingId,
    ...claims,
  };
}

// ==========================================
// DASHBOARD RESERVATION AND COLLECTION TESTS
// ==========================================

test("M2-I083: donor dashboard reports reserved and available inventory", async () => {
  const scenario = await seedDashboardScenario();

  const response = await fixtures
    .get(scenario.owner, "/donor/dashboard")
    .expect(200);

  const data = response.body.data;

  assert.equal(data.summary.activeListings, 1);
  assert.equal(data.summary.availablePortions, 15);
  assert.equal(data.summary.reservedPortions, 15);

  assert.equal(data.upcomingClaims.length, 1);
  assert.equal(
    data.upcomingClaims[0].id,
    scenario.reservedClaimId,
  );
  assert.equal(data.upcomingClaims[0].quantity, 15);
  assert.equal(data.upcomingClaims[0].status, "RESERVED");
});

test("M2-I084: donor dashboard reports authoritative completed collections", async () => {
  const scenario = await seedDashboardScenario();

  const response = await fixtures
    .get(scenario.owner, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.collectedPortions, 10);
  assert.equal(response.body.data.summary.completedCollections, 1);

  assert.equal(
    response.body.data.upcomingClaims.some(
      (claim: { id: string }) =>
        claim.id === scenario.collectedClaimId,
    ),
    false,
  );
});

test("M2-I085: receiver dashboard includes only personal active reservations", async () => {
  const scenario = await seedDashboardScenario();

  const ownerResponse = await fixtures
    .get(scenario.reservingReceiver, "/receiver/dashboard")
    .expect(200);

  const otherResponse = await fixtures
    .get(scenario.collectingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(ownerResponse.body.data.summary.activeReservations, 1);
  assert.equal(ownerResponse.body.data.upcomingClaims.length, 1);

  assert.equal(
    ownerResponse.body.data.upcomingClaims[0].id,
    scenario.reservedClaimId,
  );

  assert.equal(otherResponse.body.data.summary.activeReservations, 0);
  assert.deepEqual(otherResponse.body.data.upcomingClaims, []);
});

test("M2-I086: receiver dashboard includes only personal completed collections", async () => {
  const scenario = await seedDashboardScenario();

  const collected = await fixtures
    .get(scenario.collectingReceiver, "/receiver/dashboard")
    .expect(200);

  const reserved = await fixtures
    .get(scenario.reservingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(collected.body.data.summary.collectedPortions, 10);
  assert.equal(collected.body.data.summary.completedCollections, 1);

  assert.equal(reserved.body.data.summary.collectedPortions, 0);
  assert.equal(reserved.body.data.summary.completedCollections, 0);
});

test("M2-I087: cancelled reservations disappear while completed collections remain", async () => {
  const scenario = await seedDashboardScenario();

  await fixtures
    .post(scenario.owner, `/listings/${scenario.listingId}/cancel`)
    .send({})
    .expect(200);

  const donorResponse = await fixtures
    .get(scenario.owner, "/donor/dashboard")
    .expect(200);

  assert.deepEqual(donorResponse.body.data.summary, {
    activeListings: 0,
    availablePortions: 0,
    reservedPortions: 0,
    collectedPortions: 10,
    completedCollections: 1,
  });

  assert.deepEqual(donorResponse.body.data.upcomingClaims, []);

  const receiverResponse = await fixtures
    .get(scenario.reservingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(receiverResponse.body.data.summary.activeReservations, 0);
  assert.deepEqual(receiverResponse.body.data.upcomingClaims, []);

  const collectedResponse = await fixtures
    .get(scenario.collectingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(collectedResponse.body.data.summary.collectedPortions, 10);
  assert.equal(collectedResponse.body.data.summary.completedCollections, 1);
});

test("M2-I088: elapsed listings are excluded from active dashboard inventory", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const owner = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(owner, category.id);

  const now = Date.now();

  await prisma.foodListing.update({
    where: { id: listing.id },
    data: {
      createdAt: new Date(now - 7200000),
      pickupDeadline: new Date(now - 3600000),
    },
  });

  const response = await fixtures
    .get(owner, "/donor/dashboard")
    .expect(200);

  assert.equal(response.body.data.summary.activeListings, 0);
  assert.equal(response.body.data.summary.availablePortions, 0);
  assert.equal(response.body.data.summary.reservedPortions, 0);

  assert.ok(
    response.body.data.recentListings.some(
      (item: { id: string }) => item.id === listing.id,
    ),
  );
});


// ==========================================
// ASSOCIATED CLAIMS ACCESS AND DATA PRIVACY
// ==========================================

test("M2-I089: guest cannot access associated claims", async () => {
  const scenario = await seedDashboardScenario();

  await api
    .get(`${API_ROOT}/donor/listings/${scenario.listingId}/claims`)
    .expect(401);
});

test("M2-I090: receiver cannot access donor associated claims", async () => {
  const scenario = await seedDashboardScenario();

  await fixtures
    .get(
      scenario.reservingReceiver,
      `/donor/listings/${scenario.listingId}/claims`,
    )
    .expect(403);
});

test("M2-I091: another donor cannot access associated claims", async () => {
  const scenario = await seedDashboardScenario();
  const otherDonor = await fixtures.createAccount("DONOR");

  await fixtures
    .get(
      otherDonor,
      `/donor/listings/${scenario.listingId}/claims`,
    )
    .expect(404);
});

test("M2-I092: owner retrieves only claims associated with the requested listing", async () => {
  const scenario = await seedDashboardScenario();
  const unrelated = await seedDashboardScenario();

  const response = await fixtures
    .get(
      scenario.owner,
      `/donor/listings/${scenario.listingId}/claims`,
    )
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(Array.isArray(response.body.data));

  const ids = response.body.data.map(
    (claim: { id: string }) => claim.id,
  );

  assert.equal(ids.length, 2);

  assert.ok(ids.includes(scenario.reservedClaimId));
  assert.ok(ids.includes(scenario.collectedClaimId));

  assert.ok(!ids.includes(unrelated.reservedClaimId));
  assert.ok(!ids.includes(unrelated.collectedClaimId));
});

test("M2-I093: associated claims preserve quantities and lifecycle statuses", async () => {
  const scenario = await seedDashboardScenario();

  const response = await fixtures
    .get(
      scenario.owner,
      `/donor/listings/${scenario.listingId}/claims`,
    )
    .expect(200);

  const reserved = response.body.data.find(
    (claim: { id: string }) =>
      claim.id === scenario.reservedClaimId,
  );

  const collected = response.body.data.find(
    (claim: { id: string }) =>
      claim.id === scenario.collectedClaimId,
  );

  assert.ok(reserved);
  assert.ok(collected);

  assert.equal(reserved.quantity, 15);
  assert.equal(reserved.status, "RESERVED");
  assert.equal(reserved.collectedAt, null);

  assert.equal(collected.quantity, 10);
  assert.equal(collected.status, "COLLECTED");
  assert.ok(collected.collectedAt);
});

test("M2-I094: associated claims expose only permitted response fields", async () => {
  const scenario = await seedDashboardScenario();

  const response = await fixtures
    .get(
      scenario.owner,
      `/donor/listings/${scenario.listingId}/claims`,
    )
    .expect(200);

  assert.equal(response.body.data.length, 2);

  const allowedClaimFields = [
    "id",
    "quantity",
    "status",
    "reservedAt",
    "collectedAt",
    "cancelledAt",
    "expiredAt",
    "receiver",
  ].sort();

  for (const claim of response.body.data) {
    assert.deepEqual(
      Object.keys(claim).sort(),
      allowedClaimFields,
    );

    assert.deepEqual(
      Object.keys(claim.receiver).sort(),
      ["profile"],
    );

    assert.ok(claim.receiver.profile);

    assert.deepEqual(
      Object.keys(claim.receiver.profile).sort(),
      ["displayName", "organizationName"],
    );
  }
});

test("M2-I095: associated claims pagination returns distinct records", async () => {
  const scenario = await seedDashboardScenario();

  const endpoint =
    `/donor/listings/${scenario.listingId}/claims`;

  const first = await fixtures
    .get(scenario.owner, `${endpoint}?page=1&limit=1`)
    .expect(200);

  const second = await fixtures
    .get(scenario.owner, `${endpoint}?page=2&limit=1`)
    .expect(200);

  const third = await fixtures
    .get(scenario.owner, `${endpoint}?page=3&limit=1`)
    .expect(200);

  assert.equal(first.body.data.length, 1);
  assert.equal(second.body.data.length, 1);
  assert.equal(third.body.data.length, 0);

  assert.notEqual(
    first.body.data[0].id,
    second.body.data[0].id,
  );

  assert.deepEqual(
    [
      first.body.data[0].id,
      second.body.data[0].id,
    ].sort(),
    [
      scenario.reservedClaimId,
      scenario.collectedClaimId,
    ].sort(),
  );
});

test("M2-I096: listing without associated claims returns an empty array", async () => {
  const owner = await fixtures.createAccount("DONOR");
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(owner, category.id);

  const response = await fixtures
    .get(
      owner,
      `/donor/listings/${listing.id}/claims`,
    )
    .expect(200);

  assert.equal(response.body.success, true);
  assert.deepEqual(response.body.data, []);
});


test("M2-I105: partially reserved listings remain eligible for receiver dashboard", async () => {
  const account = await fixtures.createAccount("RECEIVER");

  const before = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  const scenario = await seedDashboardScenario();

  const after = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  assert.ok(scenario.listingId);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings + 1,
  );
});

test("M2-I106: fully reserved listings are excluded from receiver dashboard", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const scenario = await seedDashboardScenario();

  const before = await fixtures
    .get(scenario.reservingReceiver, "/receiver/dashboard")
    .expect(200);

  await prisma.$transaction(async (tx) => {
    await tx.claim.update({
      where: { id: scenario.reservedClaimId },
      data: { quantity: 30 },
    });

    await tx.foodListing.update({
      where: { id: scenario.listingId },
      data: {
        availableQuantity: 0,
        reservedQuantity: 30,
        collectedQuantity: 10,
      },
    });
  });

  const after = await fixtures
    .get(scenario.reservingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) =>
        item.id === scenario.listingId,
    ),
    false,
  );

  assert.equal(
    after.body.data.summary.activeReservations,
    1,
  );
});

test("M2-I107: elapsed listings are excluded from receiver dashboard", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const owner = await fixtures.createAccount("DONOR");
  const account = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(owner, category.id);

  const before = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  const now = Date.now();

  await prisma.foodListing.update({
    where: { id: listing.id },
    data: {
      createdAt: new Date(now - 7200000),
      pickupDeadline: new Date(now - 3600000),
    },
  });

  const after = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) => item.id === listing.id,
    ),
    false,
  );
});

test("M2-I108: inactive categories are excluded from receiver dashboard", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const owner = await fixtures.createAccount("DONOR");
  const account = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(owner, category.id);

  const before = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  await prisma.category.update({
    where: { id: category.id },
    data: { isActive: false },
  });

  const after = await fixtures
    .get(account, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) => item.id === listing.id,
    ),
    false,
  );
});



test("M2-I109: disabled donor listings are excluded from receiver dashboard", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const owner = await fixtures.createAccount("DONOR");
  const receiver = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(owner, category.id);

  const before = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  await prisma.user.update({
    where: { id: owner.id },
    data: { accountStatus: "DISABLED" },
  });

  const after = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) => item.id === listing.id,
    ),
    false,
  );
});

test("M2-I110: cancelled listings are excluded from receiver dashboard", async () => {
  const owner = await fixtures.createAccount("DONOR");
  const receiver = await fixtures.createAccount("RECEIVER");
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(owner, category.id);

  const before = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  await fixtures
    .post(owner, `/listings/${listing.id}/cancel`)
    .send({})
    .expect(200);

  const after = await fixtures
    .get(receiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) => item.id === listing.id,
    ),
    false,
  );
});

test("M2-I111: completed listings are excluded from receiver dashboard", async () => {
  const { prisma } = await import(
    "../helpers/listing-test-fixtures.js"
  );

  const scenario = await seedDashboardScenario();

  const before = await fixtures
    .get(scenario.collectingReceiver, "/receiver/dashboard")
    .expect(200);

  await prisma.$transaction(async (tx) => {
    const now = new Date();

    await tx.claim.update({
      where: { id: scenario.reservedClaimId },
      data: {
        quantity: 30,
        status: "COLLECTED",
        collectedAt: now,
      },
    });

    await tx.collection.create({
      data: {
        claimId: scenario.reservedClaimId,
        confirmedBy: scenario.owner.id,
        quantity: 30,
        collectedAt: now,
      },
    });

    await tx.pickupVerification.updateMany({
      where: { claimId: scenario.reservedClaimId },
      data: {
        invalidatedAt: now,
        codeCiphertext: null,
        verificationExpiresAt: null,
      },
    });

    await tx.foodListing.update({
      where: { id: scenario.listingId },
      data: {
        status: "COMPLETED",
        availableQuantity: 0,
        reservedQuantity: 0,
        collectedQuantity: 40,
        unavailableQuantity: 0,
      },
    });
  });

  const after = await fixtures
    .get(scenario.collectingReceiver, "/receiver/dashboard")
    .expect(200);

  assert.equal(
    after.body.data.summary.availableListings,
    before.body.data.summary.availableListings - 1,
  );

  assert.equal(
    after.body.data.recommendedListings.some(
      (item: { id: string }) =>
        item.id === scenario.listingId,
    ),
    false,
  );

  assert.equal(
    after.body.data.summary.collectedPortions,
    before.body.data.summary.collectedPortions,
  );
});
