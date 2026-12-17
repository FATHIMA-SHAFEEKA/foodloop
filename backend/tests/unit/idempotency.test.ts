import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import {
  createRequestFingerprint,
  requireIdempotencyKey,
} from "../../src/utils/idempotency.js";

test("M2-U048: accepts a valid UUID idempotency key", () => {
  const key = randomUUID();

  assert.equal(requireIdempotencyKey(key), key);
});

test("M2-U049: rejects a missing idempotency key", () => {
  assert.throws(() => requireIdempotencyKey(undefined));
});

test("M2-U050: rejects malformed idempotency keys", () => {
  for (const key of ["short", "x".repeat(129), "invalid key with spaces"]) {
    assert.throws(() => requireIdempotencyKey(key));
  }
});

test("M2-U051: produces deterministic SHA-256 fingerprints", () => {
  const first = createRequestFingerprint(
    "LISTING_PUBLISH",
    null,
    { totalQuantity: 40 },
  );

  const second = createRequestFingerprint(
    "LISTING_PUBLISH",
    null,
    { totalQuantity: 40 },
  );

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first, second);
});

test("M2-U052: normalizes object property ordering", () => {
  const first = createRequestFingerprint(
    "LISTING_PUBLISH",
    null,
    { title: "Rice", totalQuantity: 40 },
  );

  const second = createRequestFingerprint(
    "LISTING_PUBLISH",
    null,
    { totalQuantity: 40, title: "Rice" },
  );

  assert.equal(first, second);
});

test("M2-U053: distinguishes changed request payloads", () => {
  assert.notEqual(
    createRequestFingerprint(
      "LISTING_EDIT", "listing-1", { totalQuantity: 40 },
    ),
    createRequestFingerprint(
      "LISTING_EDIT", "listing-1", { totalQuantity: 50 },
    ),
  );
});

test("M2-U054: distinguishes operations and resource identities", () => {
  const first = createRequestFingerprint(
    "LISTING_EDIT", "listing-1", {},
  );

  assert.notEqual(first, createRequestFingerprint(
    "LISTING_CANCEL", "listing-1", {},
  ));

  assert.notEqual(first, createRequestFingerprint(
    "LISTING_EDIT", "listing-2", {},
  ));
});

test("M2-U055: normalizes Date values consistently", () => {
  const deadline = new Date("2030-01-01T12:00:00Z");

  assert.equal(
    createRequestFingerprint(
      "LISTING_PUBLISH", null, { deadline },
    ),
    createRequestFingerprint(
      "LISTING_PUBLISH", null,
      { deadline: deadline.toISOString() },
    ),
  );
});
