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

const { deliverNotification } = await import(
  "../../src/modules/notifications/notification-delivery.service.js"
);

const fixtures = createListingFixtures();

let donor: TestAccount;
let receiver: TestAccount;
let notificationId: string;

const eventId = randomUUID();

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");

  const notification = await deliverNotification({
    eventId,
    userId: donor.id,
    type: "CLAIM_CREATED",
    title: "Integration test notification",
    message: "Simulated reservation event.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  });

  notificationId = notification.id;

  await deliverNotification({
    eventId: randomUUID(),
    userId: receiver.id,
    type: "CLAIM_CONFIRMED",
    title: "Receiver notification",
    message: "Simulated confirmation.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  });
});

after(async () => {
  await fixtures.cleanup();
});

test("M5-I001: guest cannot access notifications", async () => {
  await api
    .get(`${API_ROOT}/notifications`)
    .expect(401);
});

test("M5-I002: donor retrieves only personal notifications", async () => {
  const response = await fixtures
    .get(donor, "/notifications")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].id, notificationId);
});

test("M5-I003: receiver cannot see donor notifications", async () => {
  const response = await fixtures
    .get(receiver, "/notifications")
    .expect(200);

  assert.equal(response.body.data.length, 1);

  assert.ok(
    response.body.data.every(
      (item: { id: string }) => item.id !== notificationId,
    ),
  );
});

test("M5-I004: unread count is account scoped", async () => {
  const response = await fixtures
    .get(donor, "/notifications/unread-count")
    .expect(200);

  assert.equal(response.body.data.unreadCount, 1);
});

test("M5-I005: invalid pagination is rejected", async () => {
  await fixtures
    .get(donor, "/notifications?page=0")
    .expect(400);
});

test("M5-I006: another account cannot mark notification read", async () => {
  await fixtures
    .patch(receiver, `/notifications/${notificationId}/read`)
    .send({})
    .expect(404);

  const notification = await prisma.notification.findUniqueOrThrow({
    where: { id: notificationId },
  });

  assert.equal(notification.readAt, null);
});

test("M5-I007: notification mutation requires CSRF", async () => {
  await fixtures
    .patch(donor, `/notifications/${notificationId}/read`)
    .unset("X-CSRF-Token")
    .send({})
    .expect(403);
});

test("M5-I008: owner marks notification as read", async () => {
  const response = await fixtures
    .patch(donor, `/notifications/${notificationId}/read`)
    .send({})
    .expect(200);

  assert.ok(response.body.data.readAt);
});

test("M5-I009: repeated delivery preserves read status", async () => {
  const previous = await prisma.notification.findUniqueOrThrow({
    where: { id: notificationId },
  });

  const repeated = await deliverNotification({
    eventId,
    userId: donor.id,
    type: "CLAIM_CREATED",
    title: previous.title,
    message: previous.message,
    entityType: previous.entityType!,
    entityId: previous.entityId!,
    occurredAt: previous.createdAt,
  });

  assert.equal(repeated.id, notificationId);
  assert.deepEqual(repeated.readAt, previous.readAt);

  assert.equal(
    await prisma.notification.count({
      where: { userId: donor.id },
    }),
    1,
  );
});

test("M5-I010: unread filter excludes read notifications", async () => {
  const response = await fixtures
    .get(donor, "/notifications?status=unread")
    .expect(200);

  assert.equal(response.body.data.length, 0);
});

test("M5-I011: read filter includes read notifications", async () => {
  const response = await fixtures
    .get(donor, "/notifications?status=read")
    .expect(200);

  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].id, notificationId);
});

test("M5-I012: mark all read affects only current account", async () => {
  await deliverNotification({
    eventId: randomUUID(),
    userId: donor.id,
    type: "CLAIM_CREATED",
    title: "Another test notification",
    message: "Simulated event.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  });

  const response = await fixtures
    .patch(donor, "/notifications/read-all")
    .send({})
    .expect(200);

  assert.equal(response.body.data.updatedCount, 1);

  assert.equal(
    await prisma.notification.count({
      where: { userId: donor.id, readAt: null },
    }),
    0,
  );

  assert.equal(
    await prisma.notification.count({
      where: { userId: receiver.id, readAt: null },
    }),
    1,
  );
});

test("M5-I013: guest cannot access personal impact", async () => {
  await api
    .get(`${API_ROOT}/impact/me`)
    .expect(401);
});

test("M5-I014: new donor has zero personal impact", async () => {
  const response = await fixtures
    .get(donor, "/impact/me")
    .expect(200);

  const data = response.body.data;

  assert.equal(data.role, "DONOR");
  assert.equal(data.lifetime.portions, 0);
  assert.equal(data.lifetime.completedCollections, 0);
  assert.equal(data.currentMonth.portions, 0);
  assert.equal(data.totalActivity, 0);
});

test("M5-I015: new receiver has zero personal impact", async () => {
  const response = await fixtures
    .get(receiver, "/impact/me")
    .expect(200);

  const data = response.body.data;

  assert.equal(data.role, "RECEIVER");
  assert.equal(data.lifetime.portions, 0);
  assert.equal(data.lifetime.completedCollections, 0);
  assert.equal(data.currentMonth.portions, 0);
  assert.equal(data.totalActivity, 0);
});

test("M5-I016: concurrent delivery creates only one notification", async () => {
  const event = {
    eventId: randomUUID(),
    userId: donor.id,
    type: "CLAIM_CREATED" as const,
    title: "Concurrent delivery",
    message: "Concurrent delivery integration test.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  };

  const results = await Promise.all(
    Array.from(
      { length: 8 },
      () => deliverNotification(event),
    ),
  );

  assert.equal(
    new Set(results.map((item) => item.id)).size,
    1,
  );

  assert.equal(
    await prisma.notification.count({
      where: {
        userId: donor.id,
        entityId: event.entityId,
        type: event.type,
      },
    }),
    1,
  );
});

test("M5-I017: same event supports different recipients", async () => {
  const event = {
    eventId: randomUUID(),
    type: "COLLECTION_CONFIRMED" as const,
    title: "Collection confirmed",
    message: "Recipient isolation integration test.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  };

  const [first, second] = await Promise.all([
    deliverNotification({
      ...event,
      userId: donor.id,
    }),
    deliverNotification({
      ...event,
      userId: receiver.id,
    }),
  ]);

  assert.notEqual(first.id, second.id);
  assert.equal(first.userId, donor.id);
  assert.equal(second.userId, receiver.id);
});

test("M5-I018: concurrent replay preserves read timestamp", async () => {
  const event = {
    eventId: randomUUID(),
    userId: donor.id,
    type: "CLAIM_CREATED" as const,
    title: "Read timestamp preservation",
    message: "Replay integration test.",
    entityType: "CLAIM",
    entityId: randomUUID(),
    occurredAt: new Date(),
  };

  const notification = await deliverNotification(event);

  await fixtures
    .patch(donor, `/notifications/${notification.id}/read`)
    .send({})
    .expect(200);

  const previous = await prisma.notification.findUniqueOrThrow({
    where: { id: notification.id },
  });

  assert.ok(previous.readAt);

  await Promise.all(
    Array.from(
      { length: 8 },
      () => deliverNotification(event),
    ),
  );

  const current = await prisma.notification.findUniqueOrThrow({
    where: { id: notification.id },
  });

  assert.deepEqual(current.readAt, previous.readAt);
});

test("M5-I019: notification pagination respects requested limit", async () => {
  const response = await fixtures
    .get(donor, "/notifications?page=1&limit=2")
    .expect(200);

  assert.equal(response.body.data.length, 2);
  assert.equal(response.body.meta.page, 1);
  assert.equal(response.body.meta.limit, 2);
  assert.ok(response.body.meta.total >= 2);
});

test("M5-I020: notification history is not publicly cacheable", async () => {
  const response = await fixtures
    .get(donor, "/notifications")
    .expect(200);

  assert.match(
    response.headers["cache-control"] ?? "",
    /no-store/,
  );
});

test("M5-I021: personal impact is not publicly cacheable", async () => {
  const response = await fixtures
    .get(receiver, "/impact/me")
    .expect(200);

  assert.match(
    response.headers["cache-control"] ?? "",
    /no-store/,
  );
});

const { processClaimNotification } = await import(
  "../../src/modules/notifications/notification-projector.service.js"
);

const { processPickupReminders } = await import(
  "../../src/modules/notifications/pickup-reminder.service.js"
);

let workflowListingId: string;
let workflowClaimId: string;

async function projectWorkflowEvent(action: string) {
  const event = await prisma.auditLog.findFirstOrThrow({
    where: {
      action,
      entityType: "CLAIM",
      entityId: workflowClaimId,
    },
    orderBy: { createdAt: "desc" },
  });

  return processClaimNotification({
    id: event.id,
    action: event.action,
    entityId: workflowClaimId,
    createdAt: event.createdAt,
  });
}

test("M5-I022: reservation creates a projectable business event", async () => {
  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(
    donor,
    category.id,
    {
      pickupDeadline: new Date(
        Date.now() + 45 * 60 * 1000,
      ).toISOString(),
    },
  );

  workflowListingId = listing.id;

  const response = await fixtures
    .post(receiver, "/claims")
    .send({
      listingId: workflowListingId,
      quantity: 5,
      acknowledged: true,
    })
    .expect(201);

  workflowClaimId = response.body.data.id;

  assert.ok(workflowClaimId);

  assert.equal(
    await projectWorkflowEvent("CLAIM_CREATED"),
    2,
  );

  const notifications = await prisma.notification.findMany({
    where: {
      entityId: workflowClaimId,
    },
  });

  assert.equal(notifications.length, 2);

  assert.ok(
    notifications.some(
      (item) =>
        item.userId === donor.id &&
        item.type === "CLAIM_CREATED",
    ),
  );

  assert.ok(
    notifications.some(
      (item) =>
        item.userId === receiver.id &&
        item.type === "CLAIM_CONFIRMED",
    ),
  );
});

test("M5-I023: replaying a business event does not duplicate notifications", async () => {
  await projectWorkflowEvent("CLAIM_CREATED");
  await projectWorkflowEvent("CLAIM_CREATED");

  assert.equal(
    await prisma.notification.count({
      where: {
        entityId: workflowClaimId,
      },
    }),
    2,
  );
});

test("M5-I024: active reservation receives one pickup reminder", async () => {
  await processPickupReminders(new Date(), 100);
  await processPickupReminders(new Date(), 100);

  const reminders = await prisma.notification.findMany({
    where: {
      entityId: workflowClaimId,
      type: "PICKUP_REMINDER",
    },
  });

  assert.equal(reminders.length, 1);
  assert.equal(reminders[0]?.userId, receiver.id);
});

test("M5-I025: uncollected reservations do not inflate impact", async () => {
  const [donorImpact, receiverImpact] = await Promise.all([
    fixtures.get(donor, "/impact/me").expect(200),
    fixtures.get(receiver, "/impact/me").expect(200),
  ]);

  assert.equal(donorImpact.body.data.lifetime.portions, 0);
  assert.equal(receiverImpact.body.data.lifetime.portions, 0);

  assert.equal(donorImpact.body.data.totalActivity, 1);
  assert.equal(receiverImpact.body.data.totalActivity, 1);
});

test("M5-I026: confirmed collection produces notifications", async () => {
  const pickup = await fixtures
    .get(receiver, `/claims/${workflowClaimId}/pickup-code`)
    .expect(200);

  const code = pickup.body.data.pickupCode;

  assert.match(code, /^\d{6}$/);

  await fixtures
    .post(donor, "/pickup/verify")
    .send({
      claimId: workflowClaimId,
      code,
    })
    .expect(200);

  await fixtures
    .post(donor, `/claims/${workflowClaimId}/collect`)
    .send({})
    .expect(200);

  assert.equal(
    await projectWorkflowEvent("COLLECTION_CONFIRMED"),
    2,
  );

  const notifications = await prisma.notification.findMany({
    where: {
      entityId: workflowClaimId,
      type: "COLLECTION_CONFIRMED",
    },
  });

  assert.equal(notifications.length, 2);

  assert.ok(
    notifications.some((item) => item.userId === donor.id),
  );

  assert.ok(
    notifications.some((item) => item.userId === receiver.id),
  );
});

test("M5-I027: confirmed collection increases both accounts' impact", async () => {
  const [donorImpact, receiverImpact] = await Promise.all([
    fixtures.get(donor, "/impact/me").expect(200),
    fixtures.get(receiver, "/impact/me").expect(200),
  ]);

  for (const response of [donorImpact, receiverImpact]) {
    const data = response.body.data;

    assert.equal(data.lifetime.portions, 5);
    assert.equal(data.lifetime.completedCollections, 1);
    assert.equal(data.currentMonth.portions, 5);
    assert.equal(data.currentMonth.completedCollections, 1);
    assert.equal(data.totalActivity, 1);
  }

  const listing = await prisma.foodListing.findUniqueOrThrow({
    where: { id: workflowListingId },
  });

  assert.equal(listing.totalQuantity, 40);
  assert.equal(listing.availableQuantity, 35);
  assert.equal(listing.reservedQuantity, 0);
  assert.equal(listing.collectedQuantity, 5);
});

const { createNotificationWorker } = await import(
  "../../src/modules/notifications/notification-worker.js"
);

test("M5-I028: listing cancellation produces a specific receiver notification", async () => {
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(donor, category.id);

  const reservation = await fixtures
    .post(receiver, "/claims")
    .send({
      listingId: listing.id,
      quantity: 3,
      acknowledged: true,
    })
    .expect(201);

  const claimId = reservation.body.data.id as string;

  await fixtures
    .post(donor, `/listings/${listing.id}/cancel`)
    .send({})
    .expect(200);

  const event = await prisma.auditLog.findFirstOrThrow({
    where: {
      entityType: "CLAIM",
      entityId: claimId,
      action: "CLAIM_CANCELLED",
    },
  });

  assert.equal(
    await processClaimNotification({
      id: event.id,
      action: event.action,
      entityId: claimId,
      createdAt: event.createdAt,
    }),
    1,
  );

  const notifications = await prisma.notification.findMany({
    where: {
      entityId: claimId,
      type: "LISTING_CANCELLED",
    },
  });

  assert.equal(notifications.length, 1);
  assert.equal(notifications[0]?.userId, receiver.id);
});

test("M5-I029: background worker processes events and persists receipts", async () => {
  const category = await fixtures.createCategory();
  const listing = await fixtures.publish(donor, category.id);

  const reservation = await fixtures
    .post(receiver, "/claims")
    .send({
      listingId: listing.id,
      quantity: 2,
      acknowledged: true,
    })
    .expect(201);

  const claimId = reservation.body.data.id as string;

  const event = await prisma.auditLog.findFirstOrThrow({
    where: {
      entityType: "CLAIM",
      entityId: claimId,
      action: "CLAIM_CREATED",
    },
  });

  const errors: unknown[] = [];

  const worker = createNotificationWorker({
    intervalMs: 1000,
    batchSize: 100,
    onError: (error) => errors.push(error),
  });

  try {
    worker.start();

    const deadline = Date.now() + 15000;

    let receipt = await prisma.notificationEventReceipt.findUnique({
      where: { eventId: event.id },
    });

    while (!receipt && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));

      receipt = await prisma.notificationEventReceipt.findUnique({
        where: { eventId: event.id },
      });
    }

    assert.equal(errors.length, 0);
    assert.ok(receipt, "Worker did not persist the event receipt.");

    const notifications = await prisma.notification.findMany({
      where: {
        entityId: claimId,
        type: {
          in: ["CLAIM_CREATED", "CLAIM_CONFIRMED"],
        },
      },
    });

    assert.equal(notifications.length, 2);
  } finally {
    await worker.stop();
  }

  assert.equal(worker.isRunning(), false);
  assert.equal(worker.isProcessing(), false);

  const restarted = createNotificationWorker({
    intervalMs: 1000,
    batchSize: 100,
    onError: (error) => errors.push(error),
  });

  try {
    restarted.start();
    await new Promise((resolve) => setTimeout(resolve, 1200));
  } finally {
    await restarted.stop();
  }

  assert.equal(errors.length, 0);

  assert.equal(
    await prisma.notificationEventReceipt.count({
      where: { eventId: event.id },
    }),
    1,
  );

  assert.equal(
    await prisma.notification.count({
      where: {
        entityId: claimId,
        type: {
          in: ["CLAIM_CREATED", "CLAIM_CONFIRMED"],
        },
      },
    }),
    2,
  );
});

test("M5-I030: rejected reservation produces no success event", async () => {
  const testDonor = await fixtures.createAccount("DONOR");
  const testReceiver = await fixtures.createAccount("RECEIVER");

  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(
    testDonor,
    category.id,
  );

  const beforeListing = await prisma.foodListing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  const beforeEvents = await prisma.auditLog.count({
    where: {
      actorId: testReceiver.id,
      entityType: "CLAIM",
      action: "CLAIM_CREATED",
    },
  });

  const response = await fixtures
    .post(testReceiver, "/claims")
    .send({
      listingId: listing.id,
      quantity: beforeListing.availableQuantity + 1,
      acknowledged: true,
    });

  assert.equal(response.status, 409);

  assert.equal(
    await prisma.claim.count({
      where: {
        listingId: listing.id,
      },
    }),
    0,
  );

  assert.equal(
    await prisma.auditLog.count({
      where: {
        actorId: testReceiver.id,
        entityType: "CLAIM",
        action: "CLAIM_CREATED",
      },
    }),
    beforeEvents,
  );

  const afterListing = await prisma.foodListing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  assert.deepEqual(afterListing, beforeListing);
});

test("M5-I031: notification failure preserves committed business state", async () => {
  const testDonor = await fixtures.createAccount("DONOR");
  const testReceiver = await fixtures.createAccount("RECEIVER");

  const category = await fixtures.createCategory();

  const listing = await fixtures.publish(
    testDonor,
    category.id,
  );

  const reservation = await fixtures
    .post(testReceiver, "/claims")
    .send({
      listingId: listing.id,
      quantity: 3,
      acknowledged: true,
    })
    .expect(201);

  const claimId = reservation.body.data.id as string;

  const event = await prisma.auditLog.findFirstOrThrow({
    where: {
      entityType: "CLAIM",
      entityId: claimId,
      action: "CLAIM_CREATED",
    },
  });

  const input = {
    id: event.id,
    action: event.action,
    entityId: claimId,
    createdAt: event.createdAt,
  };

  const beforeListing = await prisma.foodListing.findUniqueOrThrow({
    where: { id: listing.id },
  });

  const beforeClaim = await prisma.claim.findUniqueOrThrow({
    where: { id: claimId },
  });

  let attempts = 0;

  await assert.rejects(
    processClaimNotification(input, async (notification) => {
      attempts += 1;

      if (attempts === 2) {
        throw new Error("Simulated notification delivery failure.");
      }

      return deliverNotification(notification);
    }),
    /Simulated notification delivery failure/,
  );

  assert.equal(attempts, 2);

  assert.deepEqual(
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: listing.id },
    }),
    beforeListing,
  );

  assert.deepEqual(
    await prisma.claim.findUniqueOrThrow({
      where: { id: claimId },
    }),
    beforeClaim,
  );

  assert.equal(
    await prisma.notification.count({
      where: { entityId: claimId },
    }),
    1,
  );

  assert.equal(
    await processClaimNotification(input),
    2,
  );

  assert.equal(
    await prisma.notification.count({
      where: { entityId: claimId },
    }),
    2,
  );

  assert.deepEqual(
    await prisma.foodListing.findUniqueOrThrow({
      where: { id: listing.id },
    }),
    beforeListing,
  );

  assert.deepEqual(
    await prisma.claim.findUniqueOrThrow({
      where: { id: claimId },
    }),
    beforeClaim,
  );
});

test("M5-I032: completed portions remain in impact after listing cancellation", async () => {
  const [beforeDonor, beforeReceiver] = await Promise.all([
    fixtures.get(donor, "/impact/me").expect(200),
    fixtures.get(receiver, "/impact/me").expect(200),
  ]);

  assert.equal(beforeDonor.body.data.lifetime.portions, 5);
  assert.equal(beforeReceiver.body.data.lifetime.portions, 5);

  await fixtures
    .post(donor, `/listings/${workflowListingId}/cancel`)
    .send({})
    .expect(200);

  const listing = await prisma.foodListing.findUniqueOrThrow({
    where: { id: workflowListingId },
  });

  assert.equal(listing.status, "CANCELLED");
  assert.equal(listing.collectedQuantity, 5);

  const claim = await prisma.claim.findUniqueOrThrow({
    where: { id: workflowClaimId },
  });

  assert.equal(claim.status, "COLLECTED");

  const [afterDonor, afterReceiver] = await Promise.all([
    fixtures.get(donor, "/impact/me").expect(200),
    fixtures.get(receiver, "/impact/me").expect(200),
  ]);

  assert.deepEqual(
    afterDonor.body.data.lifetime,
    beforeDonor.body.data.lifetime,
  );

  assert.deepEqual(
    afterReceiver.body.data.lifetime,
    beforeReceiver.body.data.lifetime,
  );
});
