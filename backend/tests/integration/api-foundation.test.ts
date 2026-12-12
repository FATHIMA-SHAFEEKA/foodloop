
import assert from "node:assert/strict";
import { test } from "node:test";

import request from "supertest";

import app from "../../src/app.js";

const api = request(app);

test("BE-I001: health endpoint returns the documented response", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  assert.deepEqual(response.body, {
    success: true,
    data: {
      status: "ok",
    },
  });
});

test("BE-I002: health endpoint returns JSON", async () => {
  await api
    .get("/api/v1/health")
    .expect("Content-Type", /application\/json/)
    .expect(200);
});

test("BE-I003: health response prevents caching", async () => {
  await api
    .get("/api/v1/health")
    .expect("Cache-Control", "no-store")
    .expect(200);
});

test("BE-I004: health response exposes no infrastructure details", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  assert.deepEqual(
    Object.keys(response.body).sort(),
    ["data", "success"],
  );

  assert.deepEqual(
    Object.keys(response.body.data),
    ["status"],
  );
});

test("BE-I005: unknown endpoint returns the documented error", async () => {
  const response = await api
    .get("/api/v1/nonexistent")
    .expect(404);

  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: "RESOURCE_NOT_FOUND",
      message: "The requested resource was not found.",
    },
  });
});

test("BE-I006: unsupported API version returns 404", async () => {
  await api
    .get("/api/v2/health")
    .expect(404);
});

test("BE-I007: unsupported health method returns 404", async () => {
  await api
    .post("/api/v1/health")
    .expect(404);
});


test("BE-I008: response includes a generated request ID", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  const requestId = response.headers["x-request-id"];

  assert.ok(
    typeof requestId === "string",
    "Expected X-Request-ID response header",
  );

  assert.match(
    requestId,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
});


test("BE-I009: separate requests receive unique IDs", async () => {
  const first = await api
    .get("/api/v1/health")
    .expect(200);

  const second = await api
    .get("/api/v1/health")
    .expect(200);

  assert.notEqual(
    first.headers["x-request-id"],
    second.headers["x-request-id"],
  );
});

test("BE-I010: client-supplied request ID is not trusted", async () => {
  const response = await api
    .get("/api/v1/health")
    .set("X-Request-ID", "untrusted-client-id")
    .expect(200);

  assert.notEqual(
    response.headers["x-request-id"],
    "untrusted-client-id",
  );
});

test("BE-I011: security headers are applied", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  assert.equal(
    response.headers["x-content-type-options"],
    "nosniff",
  );

  assert.ok(
    response.headers["content-security-policy"],
  );

  assert.ok(
    response.headers["x-frame-options"],
  );

  assert.equal(
    response.headers["referrer-policy"],
    "no-referrer",
  );
});

test("BE-I012: framework disclosure header is absent", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  assert.equal(
    response.headers["x-powered-by"],
    undefined,
  );
});

test("BE-I013: API responses include rate-limit headers", async () => {
  const response = await api
    .get("/api/v1/health")
    .expect(200);

  assert.ok(response.headers["ratelimit"]);
  assert.ok(response.headers["ratelimit-policy"]);
});

test("BE-I014: malformed JSON returns a safe validation error", async () => {
  const response = await api
    .post("/api/v1/nonexistent")
    .set("Content-Type", "application/json")
    .send("{invalid-json")
    .expect(400);

  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "The request contains invalid JSON.",
    },
  });
});

test("BE-I015: oversized JSON payload is rejected", async () => {
  const response = await api
    .post("/api/v1/nonexistent")
    .send({
      value: "a".repeat(1024 * 1024),
    })
    .expect(413);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "PAYLOAD_TOO_LARGE",
  );
});

test("BE-I016: error responses include request correlation", async () => {
  const response = await api
    .get("/api/v1/nonexistent")
    .expect(404);

  assert.ok(response.headers["x-request-id"]);
});

test("BE-I017: unapproved origins receive no CORS permission", async () => {
  const response = await api
    .get("/api/v1/health")
    .set("Origin", "https://unapproved.example")
    .expect(200);

  assert.equal(
    response.headers["access-control-allow-origin"],
    undefined,
  );
});
