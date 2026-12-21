import assert from "node:assert/strict";
import { test } from "node:test";

import {
  notificationId,
} from "../../src/modules/notifications/notification-delivery.service.js";

const event = {
  eventId: "event-001",
  userId: "user-001",
  type: "CLAIM_CREATED" as const,
};

test("M5-U001: notification identity is deterministic", () => {
  assert.equal(
    notificationId(event),
    notificationId({ ...event }),
  );
});

test("M5-U002: different events produce different IDs", () => {
  assert.notEqual(
    notificationId(event),
    notificationId({
      ...event,
      eventId: "event-002",
    }),
  );
});

test("M5-U003: notification identity is recipient scoped", () => {
  assert.notEqual(
    notificationId(event),
    notificationId({
      ...event,
      userId: "user-002",
    }),
  );
});

test("M5-U004: notification identity is type scoped", () => {
  assert.notEqual(
    notificationId(event),
    notificationId({
      ...event,
      type: "CLAIM_CONFIRMED",
    }),
  );
});

test("M5-U005: notification identity is a valid UUID v8", () => {
  assert.match(
    notificationId(event),
    /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});
