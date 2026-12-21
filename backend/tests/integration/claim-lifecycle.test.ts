import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { before, after, test } from "node:test";

process.env.PICKUP_ENCRYPTION_KEY =
  randomBytes(32).toString("hex");

process.env.PICKUP_DIGEST_KEY =
  randomBytes(32).toString("hex");

const {
  prisma,
  api,
  API_ROOT,
  createListingFixtures,
} = await import(
  "../helpers/listing-test-fixtures.js"
);

import type {
  TestAccount,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let otherDonor: TestAccount;
let receiver: TestAccount;
let otherReceiver: TestAccount;
let categoryId: string;

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  otherDonor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");
  otherReceiver = await fixtures.createAccount("RECEIVER");

  categoryId =
    (await fixtures.createCategory()).id;
});

after(async () => {
  await fixtures.cleanup();
});

async function publish(quantity = 40) {
  return fixtures.publish(
    donor,
    categoryId,
    { totalQuantity: quantity },
  );
}

function reserve(
  account: TestAccount,
  listingId: string,
  quantity: number,
  key = randomUUID(),
) {
  return fixtures
    .post(account, "/claims", key)
    .send({
      listingId,
      quantity,
      acknowledged: true,
    });
}

async function createReservation(
  quantity = 10,
  totalQuantity = 40,
) {
  const listing = await publish(totalQuantity);

  const response = await reserve(
    receiver,
    listing.id,
    quantity,
  ).expect(201);

  return {
    listing,
    claim: response.body.data,
  };
}

async function inventory(
  listingId: string,
  available: number,
  reserved: number,
  collected: number,
) {
  const stored =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: listingId },
    });

  assert.equal(stored.availableQuantity, available);
  assert.equal(stored.reservedQuantity, reserved);
  assert.equal(stored.collectedQuantity, collected);

  assert.equal(
    stored.totalQuantity,
    stored.availableQuantity +
      stored.reservedQuantity +
      stored.collectedQuantity +
      stored.unavailableQuantity,
  );

  return stored;
}

async function pickupCode(claimId: string) {
  const response = await fixtures
    .get(receiver, `/claims/${claimId}/pickup-code`)
    .expect(200);

  const code = response.body.data.pickupCode;

  assert.match(code, /^[0-9]{6}$/);

  return code as string;
}

async function verify(claimId: string) {
  const code = await pickupCode(claimId);

  return fixtures
    .post(donor, "/pickup/verify")
    .send({ claimId, code })
    .expect(200);
}

test("M3-I001: receiver reserves partial quantity", async () => {
  const { listing, claim } =
    await createReservation(15);

  assert.equal(claim.quantity, 15);
  assert.equal(claim.status, "RESERVED");

  await inventory(listing.id, 25, 15, 0);

  const stored =
    await prisma.claim.findUniqueOrThrow({
      where: { id: claim.id },
    });

  assert.ok(stored.acknowledgedAt);
  assert.equal(stored.receiverId, receiver.id);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.ok(credential.codeCiphertext);
  assert.match(credential.codeHash, /^[a-f0-9]{64}$/);
});

test("M3-I002: multiple receivers reserve the same listing", async () => {
  const listing = await publish();

  await reserve(receiver, listing.id, 15)
    .expect(201);

  await reserve(otherReceiver, listing.id, 20)
    .expect(201);

  await inventory(listing.id, 5, 35, 0);
});

test("M3-I003: overbooking is rejected", async () => {
  const listing = await publish();

  await reserve(receiver, listing.id, 41)
    .expect(409);

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I004: duplicate active reservation is rejected", async () => {
  const { listing } =
    await createReservation(10);

  await reserve(receiver, listing.id, 5)
    .expect(409);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I005: reservation replay does not reduce inventory twice", async () => {
  const listing = await publish();
  const key = randomUUID();

  const first = await reserve(
    receiver, listing.id, 10, key,
  ).expect(201);

  const second = await reserve(
    receiver, listing.id, 10, key,
  ).expect(201);

  assert.deepEqual(first.body, second.body);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.claim.count({
      where: { listingId: listing.id },
    }),
    1,
  );
});

test("M3-I006: changed payload with same key is rejected", async () => {
  const listing = await publish();
  const key = randomUUID();

  await reserve(receiver, listing.id, 10, key)
    .expect(201);

  await reserve(receiver, listing.id, 15, key)
    .expect(409);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I007: donor cannot create receiver reservation", async () => {
  const listing = await publish();

  await reserve(donor, listing.id, 10)
    .expect(403);

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I008: acknowledgement is mandatory", async () => {
  const listing = await publish();

  await fixtures.post(receiver, "/claims")
    .send({
      listingId: listing.id,
      quantity: 10,
      acknowledged: false,
    })
    .expect(400);

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I009: reservation history is receiver scoped", async () => {
  const { claim } =
    await createReservation();

  const response = await fixtures
    .get(receiver, "/claims/me?limit=100")
    .expect(200);

  assert.ok(Array.isArray(response.body.data));

  assert.ok(
    response.body.data.some(
      (item: { id: string }) => item.id === claim.id,
    ),
  );

  const other = await fixtures
    .get(otherReceiver, "/claims/me?limit=100")
    .expect(200);

  assert.equal(
    other.body.data.some(
      (item: { id: string }) => item.id === claim.id,
    ),
    false,
  );
});

test("M3-I010: claim details enforce ownership", async () => {
  const { claim } =
    await createReservation();

  await fixtures
    .get(receiver, `/claims/${claim.id}`)
    .expect(200);

  await fixtures
    .get(donor, `/claims/${claim.id}`)
    .expect(200);

  await fixtures
    .get(otherReceiver, `/claims/${claim.id}`)
    .expect(404);

  await fixtures
    .get(otherDonor, `/claims/${claim.id}`)
    .expect(404);
});

test("M3-I011: pickup code is private to owning receiver", async () => {
  const { claim } =
    await createReservation();

  const response = await fixtures
    .get(receiver, `/claims/${claim.id}/pickup-code`)
    .expect(200);

  assert.match(
    response.body.data.pickupCode,
    /^[0-9]{6}$/,
  );

  assert.equal(
    response.headers["cache-control"],
    "no-store",
  );

  await fixtures
    .get(otherReceiver, `/claims/${claim.id}/pickup-code`)
    .expect(404);

  await fixtures
    .get(donor, `/claims/${claim.id}/pickup-code`)
    .expect(403);

  await api
    .get(`${API_ROOT}/claims/${claim.id}/pickup-code`)
    .expect(401);
});

test("M3-I012: normal claim details exclude private credentials", async () => {
  const { claim } =
    await createReservation();

  const response = await fixtures
    .get(donor, `/claims/${claim.id}`)
    .expect(200);

  const serialized = JSON.stringify(response.body);

  for (const field of [
    "pickupCode",
    "codeHash",
    "codeCiphertext",
    "pickupAddress",
  ]) {
    assert.equal(
      serialized.includes(`"${field}"`),
      false,
    );
  }
});

test("M3-I013: cancellation restores available inventory", async () => {
  const { listing, claim } =
    await createReservation(15);

  await fixtures
    .post(receiver, `/claims/${claim.id}/cancel`)
    .send({})
    .expect(200);

  await inventory(listing.id, 40, 0, 0);

  const stored =
    await prisma.claim.findUniqueOrThrow({
      where: { id: claim.id },
    });

  assert.equal(stored.status, "CANCELLED");

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.ok(credential.invalidatedAt);
  assert.equal(credential.codeCiphertext, null);

  await fixtures
    .get(receiver, `/claims/${claim.id}/pickup-code`)
    .expect(409);
});

test("M3-I014: correct verification does not modify inventory", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  await inventory(listing.id, 30, 10, 0);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.verifiedBy, donor.id);
  assert.ok(credential.verifiedSessionId);
  assert.ok(credential.verificationExpiresAt);
  assert.equal(credential.consumedAt, null);
});

test("M3-I015: collection without verification is rejected", async () => {
  const { listing, claim } =
    await createReservation(10);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    0,
  );
});

test("M3-I016: partial collection updates inventory atomically", async () => {
  const { listing, claim } =
    await createReservation(15);

  await verify(claim.id);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  const stored =
    await inventory(listing.id, 25, 0, 15);

  assert.equal(stored.status, "ACTIVE");

  const collected =
    await prisma.claim.findUniqueOrThrow({
      where: { id: claim.id },
    });

  assert.equal(collected.status, "COLLECTED");

  const collection =
    await prisma.collection.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(collection.quantity, 15);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.ok(credential.consumedAt);
  assert.equal(credential.codeCiphertext, null);
});

test("M3-I017: full collection completes the listing", async () => {
  const { listing, claim } =
    await createReservation(40);

  await verify(claim.id);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  const stored =
    await inventory(listing.id, 0, 0, 40);

  assert.equal(stored.status, "COMPLETED");
  assert.ok(stored.completedAt);
});

test("M3-I018: collection replay creates one permanent record", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  const key = randomUUID();

  const first = await fixtures
    .post(donor, `/claims/${claim.id}/collect`, key)
    .send({})
    .expect(200);

  const second = await fixtures
    .post(donor, `/claims/${claim.id}/collect`, key)
    .send({})
    .expect(200);

  assert.deepEqual(first.body, second.body);

  await inventory(listing.id, 30, 0, 10);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    1,
  );
});

test("M3-I019: collected reservation cannot be collected again", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await inventory(listing.id, 30, 0, 10);
});

test("M3-I020: unrelated donor cannot collect reservation", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  await fixtures
    .post(otherDonor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(404);

  await inventory(listing.id, 30, 10, 0);
});


test("M3-I021: concurrent reservations cannot overbook inventory", async () => {
  const listing = await publish();

  const results = await Promise.all([
    reserve(receiver, listing.id, 30),
    reserve(otherReceiver, listing.id, 30),
  ]);

  assert.deepEqual(
    results.map(result => result.status).sort(),
    [201, 409],
  );

  await inventory(listing.id, 10, 30, 0);

  assert.equal(
    await prisma.claim.count({
      where: {
        listingId: listing.id,
        status: "RESERVED",
      },
    }),
    1,
  );
});

test("M3-I022: concurrent compatible reservations both succeed", async () => {
  const listing = await publish();

  const results = await Promise.all([
    reserve(receiver, listing.id, 15),
    reserve(otherReceiver, listing.id, 25),
  ]);

  assert.deepEqual(
    results.map(result => result.status),
    [201, 201],
  );

  await inventory(listing.id, 0, 40, 0);
});

test("M3-I023: concurrent duplicate receiver reservations are rejected", async () => {
  const listing = await publish();

  const results = await Promise.all([
    reserve(receiver, listing.id, 10),
    reserve(receiver, listing.id, 10),
  ]);

  assert.deepEqual(
    results.map(result => result.status).sort(),
    [201, 409],
  );

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I024: concurrent same-key reservations replay one result", async () => {
  const listing = await publish();
  const key = randomUUID();

  const results = await Promise.all([
    reserve(receiver, listing.id, 10, key),
    reserve(receiver, listing.id, 10, key),
  ]);

  assert.equal(results[0]!.status, 201);
  assert.equal(results[1]!.status, 201);

  assert.deepEqual(
    results[0]!.body,
    results[1]!.body,
  );

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.claim.count({
      where: { listingId: listing.id },
    }),
    1,
  );
});

test("M3-I025: concurrent cancellation restores inventory once", async () => {
  const { listing, claim } =
    await createReservation(10);

  const results = await Promise.all([
    fixtures.post(
      receiver,
      `/claims/${claim.id}/cancel`,
      randomUUID(),
    ).send({}),

    fixtures.post(
      receiver,
      `/claims/${claim.id}/cancel`,
      randomUUID(),
    ).send({}),
  ]);

  assert.deepEqual(
    results.map(result => result.status).sort(),
    [200, 409],
  );

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I026: concurrent collection requests create one collection", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  const results = await Promise.all([
    fixtures.post(
      donor,
      `/claims/${claim.id}/collect`,
      randomUUID(),
    ).send({}),

    fixtures.post(
      donor,
      `/claims/${claim.id}/collect`,
      randomUUID(),
    ).send({}),
  ]);

  assert.deepEqual(
    results.map(result => result.status).sort(),
    [200, 409],
  );

  await inventory(listing.id, 30, 0, 10);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    1,
  );
});

test("M3-I027: concurrent same-key collections replay safely", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  const key = randomUUID();

  const results = await Promise.all([
    fixtures.post(
      donor,
      `/claims/${claim.id}/collect`,
      key,
    ).send({}),

    fixtures.post(
      donor,
      `/claims/${claim.id}/collect`,
      key,
    ).send({}),
  ]);

  assert.equal(results[0]!.status, 200);
  assert.equal(results[1]!.status, 200);

  assert.deepEqual(
    results[0]!.body,
    results[1]!.body,
  );

  await inventory(listing.id, 30, 0, 10);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    1,
  );
});

test("M3-I028: cancellation and collection cannot both succeed", async () => {
  const { listing, claim } =
    await createReservation(10);

  await verify(claim.id);

  const results = await Promise.all([
    fixtures.post(
      receiver,
      `/claims/${claim.id}/cancel`,
    ).send({}),

    fixtures.post(
      donor,
      `/claims/${claim.id}/collect`,
    ).send({}),
  ]);

  assert.deepEqual(
    results.map(result => result.status).sort(),
    [200, 409],
  );

  const stored =
    await prisma.claim.findUniqueOrThrow({
      where: { id: claim.id },
    });

  if (stored.status === "CANCELLED") {
    await inventory(listing.id, 40, 0, 0);

    assert.equal(
      await prisma.collection.count({
        where: { claimId: claim.id },
      }),
      0,
    );
  } else {
    assert.equal(stored.status, "COLLECTED");

    await inventory(listing.id, 30, 0, 10);

    assert.equal(
      await prisma.collection.count({
        where: { claimId: claim.id },
      }),
      1,
    );
  }
});

test("M3-I029: incorrect pickup verification persists failure state", async () => {
  const { listing, claim } =
    await createReservation();

  const correct = await pickupCode(claim.id);

  const incorrect =
    correct === "000000" ? "000001" : "000000";

  await fixtures
    .post(donor, "/pickup/verify")
    .send({
      claimId: claim.id,
      code: incorrect,
    })
    .expect(400);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.failedAttempts, 1);
  assert.equal(credential.verifiedAt, null);

  assert.equal(
    await prisma.auditLog.count({
      where: {
        actorId: donor.id,
        action: "PICKUP_VERIFICATION_FAILED",
        entityId: listing.id,
      },
    }),
    1,
  );

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I030: verification attempt limit persists", async () => {
  const { listing, claim } =
    await createReservation();

  const correct = await pickupCode(claim.id);

  const incorrect =
    correct === "000000" ? "000001" : "000000";

  for (let attempt = 1; attempt <= 5; attempt++) {
    await fixtures
      .post(donor, "/pickup/verify")
      .send({
        claimId: claim.id,
        code: incorrect,
      })
      .expect(attempt === 5 ? 429 : 400);
  }

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.failedAttempts, 5);
  assert.ok(credential.lockedUntil);

  assert.ok(
    credential.lockedUntil.getTime() > Date.now(),
  );

  await fixtures
    .post(donor, "/pickup/verify")
    .send({
      claimId: claim.id,
      code: correct,
    })
    .expect(429);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I031: unrelated donor cannot verify pickup", async () => {
  const { listing, claim } =
    await createReservation();

  const code = await pickupCode(claim.id);

  await fixtures
    .post(otherDonor, "/pickup/verify")
    .send({ claimId: claim.id, code })
    .expect(404);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.verifiedAt, null);
  assert.equal(credential.failedAttempts, 0);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I032: receiver cannot verify pickup", async () => {
  const { listing, claim } =
    await createReservation();

  const code = await pickupCode(claim.id);

  await fixtures
    .post(receiver, "/pickup/verify")
    .send({ claimId: claim.id, code })
    .expect(403);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I033: expired pickup credential cannot be retrieved or verified", async () => {
  const { listing, claim } =
    await createReservation();

  const code = await pickupCode(claim.id);

  await prisma.pickupVerification.update({
    where: { claimId: claim.id },
    data: {
      expiresAt: new Date(Date.now() - 1000),
    },
  });

  await fixtures
    .get(receiver, `/claims/${claim.id}/pickup-code`)
    .expect(409);

  await fixtures
    .post(donor, "/pickup/verify")
    .send({ claimId: claim.id, code })
    .expect(409);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I034: expired verification cannot authorize collection", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  await prisma.pickupVerification.update({
    where: { claimId: claim.id },
    data: {
      verificationExpiresAt:
        new Date(Date.now() - 1000),
    },
  });

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    0,
  );
});

test("M3-I035: consumed pickup credential cannot be reused", async () => {
  const { listing, claim } =
    await createReservation();

  const code = await pickupCode(claim.id);

  await verify(claim.id);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  await fixtures
    .get(receiver, `/claims/${claim.id}/pickup-code`)
    .expect(409);

  await fixtures
    .post(donor, "/pickup/verify")
    .send({ claimId: claim.id, code })
    .expect(409);

  await inventory(listing.id, 30, 0, 10);
});


test("M3-I036: cancellation replay restores inventory only once", async () => {
  const { listing, claim } =
    await createReservation();

  const key = randomUUID();

  const first = await fixtures
    .post(receiver, `/claims/${claim.id}/cancel`, key)
    .send({})
    .expect(200);

  const second = await fixtures
    .post(receiver, `/claims/${claim.id}/cancel`, key)
    .send({})
    .expect(200);

  assert.deepEqual(first.body, second.body);

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I037: unrelated receiver cannot cancel reservation", async () => {
  const { listing, claim } =
    await createReservation();

  await fixtures
    .post(otherReceiver, `/claims/${claim.id}/cancel`)
    .send({})
    .expect(404);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I038: donor listing cancellation invalidates pickup credentials", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  await fixtures
    .post(donor, `/listings/${listing.id}/cancel`)
    .send({})
    .expect(200);

  const stored =
    await prisma.claim.findUniqueOrThrow({
      where: { id: claim.id },
    });

  assert.equal(stored.status, "CANCELLED");

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.ok(credential.invalidatedAt);
  assert.equal(credential.codeCiphertext, null);

  const updated =
    await inventory(listing.id, 0, 0, 0);

  assert.equal(updated.status, "CANCELLED");
  assert.equal(updated.unavailableQuantity, 40);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);
});

test("M3-I039: cancelled reservation permits a new reservation", async () => {
  const { listing, claim } =
    await createReservation();

  await fixtures
    .post(receiver, `/claims/${claim.id}/cancel`)
    .send({})
    .expect(200);

  const next = await reserve(
    receiver,
    listing.id,
    15,
  ).expect(201);

  assert.notEqual(next.body.data.id, claim.id);

  await inventory(listing.id, 25, 15, 0);
});

test("M3-I040: collection authorization is bound to the verified session", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  await prisma.pickupVerification.update({
    where: { claimId: claim.id },
    data: {
      verifiedSessionId: null,
    },
  });

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    0,
  );
});

test("M3-I041: failed verification invalidates previous authorization", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  const correct = await pickupCode(claim.id);

  const incorrect =
    correct === "000000" ? "000001" : "000000";

  await fixtures
    .post(donor, "/pickup/verify")
    .send({
      claimId: claim.id,
      code: incorrect,
    })
    .expect(400);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.verifiedAt, null);
  assert.equal(credential.verifiedSessionId, null);
  assert.equal(credential.verificationExpiresAt, null);

  await inventory(listing.id, 30, 10, 0);
});

test("M3-I042: expired listing cannot accept new reservations", async () => {
  const listing = await publish();

  const now = Date.now();

  await prisma.foodListing.update({
    where: { id: listing.id },
    data: {
      createdAt: new Date(now - 3600000),
      preparedAt: new Date(now - 7200000),
      packagedAt: new Date(now - 5400000),
      pickupDeadline: new Date(now - 60000),
    },
  });

  const expiredListing =
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: listing.id },
    });

  assert.equal(expiredListing.status, "ACTIVE");

  assert.ok(
    expiredListing.pickupDeadline.getTime() < Date.now(),
  );

  await reserve(receiver, listing.id, 10)
    .expect(409);

  await inventory(listing.id, 40, 0, 0);

  assert.equal(
    await prisma.claim.count({
      where: { listingId: listing.id },
    }),
    0,
  );
});

test("M3-I043: invalid verification input does not consume an attempt", async () => {
  const { listing, claim } =
    await createReservation();

  await fixtures
    .post(donor, "/pickup/verify")
    .send({
      claimId: claim.id,
      code: "invalid",
    })
    .expect(400);

  const credential =
    await prisma.pickupVerification.findUniqueOrThrow({
      where: { claimId: claim.id },
    });

  assert.equal(credential.failedAttempts, 0);
  assert.equal(credential.verifiedAt, null);

  await inventory(listing.id, 30, 10, 0);
});


test("M3-I044: credential generation failure rolls back reservation", async () => {
  const listing = await publish();

  const previousKey =
    process.env.PICKUP_ENCRYPTION_KEY;

  try {
    process.env.PICKUP_ENCRYPTION_KEY = "invalid-test-key";

    await reserve(receiver, listing.id, 10)
      .expect(500);
  } finally {
    if (previousKey === undefined) {
      delete process.env.PICKUP_ENCRYPTION_KEY;
    } else {
      process.env.PICKUP_ENCRYPTION_KEY = previousKey;
    }
  }

  await inventory(listing.id, 40, 0, 0);

  assert.equal(
    await prisma.claim.count({
      where: { listingId: listing.id },
    }),
    0,
  );

  assert.equal(
    await prisma.pickupVerification.count({
      where: {
        claim: {
          listingId: listing.id,
        },
      },
    }),
    0,
  );
});

test("M3-I045: failed reservation rolls back idempotency record", async () => {
  const listing = await publish();
  const key = randomUUID();

  const previousKey =
    process.env.PICKUP_DIGEST_KEY;

  try {
    process.env.PICKUP_DIGEST_KEY = "invalid-test-key";

    await reserve(receiver, listing.id, 10, key)
      .expect(500);
  } finally {
    if (previousKey === undefined) {
      delete process.env.PICKUP_DIGEST_KEY;
    } else {
      process.env.PICKUP_DIGEST_KEY = previousKey;
    }
  }

  assert.equal(
    await prisma.idempotencyKey.count({
      where: {
        userId: receiver.id,
        requestKey: key,
      },
    }),
    0,
  );

  await inventory(listing.id, 40, 0, 0);
});

test("M3-I046: failed reservation can retry using original key", async () => {
  const listing = await publish();
  const key = randomUUID();

  const previousKey =
    process.env.PICKUP_ENCRYPTION_KEY;

  try {
    process.env.PICKUP_ENCRYPTION_KEY = "invalid-test-key";

    await reserve(receiver, listing.id, 10, key)
      .expect(500);
  } finally {
    if (previousKey === undefined) {
      delete process.env.PICKUP_ENCRYPTION_KEY;
    } else {
      process.env.PICKUP_ENCRYPTION_KEY = previousKey;
    }
  }

  await reserve(receiver, listing.id, 10, key)
    .expect(201);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.claim.count({
      where: { listingId: listing.id },
    }),
    1,
  );
});

async function createAdditionalDonorSession(): Promise<TestAccount> {
  const { createSession } = await import(
    "../../src/modules/auth/session.service.js"
  );

  const { authConfig } = await import(
    "../../src/config/auth.js"
  );

  const session = await createSession(donor.id);

  const account: TestAccount = {
    ...donor,
    cookie: `${authConfig.sessionCookieName}=${session.token}`,
    csrfToken: "",
  };

  const response = await fixtures
    .get(account, "/auth/csrf-token")
    .expect(200);

  account.csrfToken =
    response.body.data.csrfToken as string;

  assert.match(
    account.csrfToken,
    /^[a-f0-9]{64}$/,
  );

  assert.notEqual(account.cookie, donor.cookie);
  assert.notEqual(account.csrfToken, donor.csrfToken);

  return account;
}

test("M3-I047: another valid donor session cannot reuse pickup authorization", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  const secondSession =
    await createAdditionalDonorSession();

  await fixtures
    .post(secondSession, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await inventory(listing.id, 30, 10, 0);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    0,
  );

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  await inventory(listing.id, 30, 0, 10);
});

test("M3-I048: another session can collect after independent verification", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  const secondSession =
    await createAdditionalDonorSession();

  const code = await pickupCode(claim.id);

  await fixtures
    .post(secondSession, "/pickup/verify")
    .send({
      claimId: claim.id,
      code,
    })
    .expect(200);

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`)
    .send({})
    .expect(409);

  await fixtures
    .post(secondSession, `/claims/${claim.id}/collect`)
    .send({})
    .expect(200);

  await inventory(listing.id, 30, 0, 10);

  assert.equal(
    await prisma.collection.count({
      where: { claimId: claim.id },
    }),
    1,
  );
});


async function collectionSnapshot(
  listingId: string,
  claimId: string,
  key: string,
) {
  return {
    listing: await prisma.foodListing.findUniqueOrThrow({
      where: { id: listingId },
    }),

    claim: await prisma.claim.findUniqueOrThrow({
      where: { id: claimId },
    }),

    credential: await prisma.pickupVerification.findFirstOrThrow({
      where: { claimId },
    }),

    collections: await prisma.collection.findMany({
      where: { claimId },
      orderBy: { id: "asc" },
    }),

    auditCount: await prisma.auditLog.count({
      where: {
        entityId: claimId,
        action: "COLLECTION_CONFIRMED",
      },
    }),

    idempotencyCount: await prisma.idempotencyKey.count({
      where: {
        userId: donor.id,
        requestKey: key,
      },
    }),
  };
}

test("M3-I049: inconsistent inventory prevents partial collection", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  const key = randomUUID();

  await prisma.foodListing.update({
    where: { id: listing.id },
    data: {
      availableQuantity: 35,
      reservedQuantity: 5,
    },
  });

  try {
    const beforeState = await collectionSnapshot(
      listing.id,
      claim.id,
      key,
    );

    await fixtures
      .post(donor, `/claims/${claim.id}/collect`, key)
      .send({})
      .expect(409);

    const afterState = await collectionSnapshot(
      listing.id,
      claim.id,
      key,
    );

    assert.deepEqual(afterState, beforeState);

    assert.equal(afterState.claim.status, "RESERVED");
    assert.equal(afterState.credential.consumedAt, null);
    assert.equal(afterState.collections.length, 0);
    assert.equal(afterState.idempotencyCount, 0);
  } finally {
    await prisma.foodListing.update({
      where: { id: listing.id },
      data: {
        availableQuantity: 30,
        reservedQuantity: 10,
      },
    });
  }

  await fixtures
    .post(donor, `/claims/${claim.id}/collect`, key)
    .send({})
    .expect(200);

  await inventory(listing.id, 30, 0, 10);
});

test("M3-I050: collection database failure rolls back all preceding mutations", async () => {
  const { listing, claim } =
    await createReservation();

  await verify(claim.id);

  const key = randomUUID();

  const conflictingRecord = await prisma.collection.create({
    data: {
      claimId: claim.id,
      confirmedBy: donor.id,
      quantity: 10,
      collectedAt: new Date(),
    },
  });

  try {
    const beforeState = await collectionSnapshot(
      listing.id,
      claim.id,
      key,
    );

    const response = await fixtures
      .post(donor, `/claims/${claim.id}/collect`, key)
      .send({});

    assert.ok(
      response.status === 409 ||
      response.status === 500,
      `Unexpected response status: ${response.status}`,
    );

    const afterState = await collectionSnapshot(
      listing.id,
      claim.id,
      key,
    );

    assert.deepEqual(afterState, beforeState);

    assert.equal(afterState.claim.status, "RESERVED");

    assert.equal(
      afterState.credential.consumedAt,
      null,
    );

    assert.ok(
      afterState.credential.codeCiphertext,
    );

    assert.equal(
      afterState.idempotencyCount,
      0,
    );

    assert.equal(
      afterState.auditCount,
      0,
    );

    assert.equal(
      afterState.collections.length,
      1,
    );

    await inventory(listing.id, 30, 10, 0);
  } finally {
    await prisma.collection.delete({
      where: { id: conflictingRecord.id },
    });
  }

  const completed = await fixtures
    .post(donor, `/claims/${claim.id}/collect`, key)
    .send({})
    .expect(200);

  const finalState = await collectionSnapshot(
    listing.id,
    claim.id,
    key,
  );

  assert.equal(finalState.claim.status, "COLLECTED");
  assert.ok(finalState.credential.consumedAt);
  assert.equal(finalState.credential.codeCiphertext, null);
  assert.equal(finalState.collections.length, 1);
  assert.equal(finalState.auditCount, 1);
  assert.equal(finalState.idempotencyCount, 1);

  await inventory(listing.id, 30, 0, 10);

  const replay = await fixtures
    .post(donor, `/claims/${claim.id}/collect`, key)
    .send({})
    .expect(200);

  assert.deepEqual(replay.body, completed.body);

  assert.deepEqual(
    await collectionSnapshot(
      listing.id,
      claim.id,
      key,
    ),
    finalState,
  );
});
