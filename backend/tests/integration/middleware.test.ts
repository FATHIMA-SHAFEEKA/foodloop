
import assert from "node:assert/strict";
import { test } from "node:test";

import express from "express";
import request from "supertest";
import { z } from "zod";

import {
  AppError,
} from "../../src/errors/app-error.js";

import {
  errorHandler,
} from "../../src/middleware/error.middleware.js";

import {
  validate,
} from "../../src/middleware/validate.middleware.js";

import {
  requireJson,
} from "../../src/middleware/content-type.middleware.js";

import {
  requestIdMiddleware,
} from "../../src/middleware/request-id.middleware.js";

import {
  createApiRateLimiter,
} from "../../src/middleware/rate-limit.middleware.js";

import {
  getValidatedData,
} from "../../src/utils/validated-data.js";

import {
  sendSuccess,
  sendPaginated,
  sendNoContent,
  sendError,
} from "../../src/utils/api-response.js";

const bodySchema = z.strictObject({
  quantity: z.number().int().positive(),
  name: z.string().trim().min(1).max(100),
});

const querySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const paramsSchema = z.strictObject({
  id: z.uuid(),
});

function createTestApp() {
  const app = express();

  app.use(requestIdMiddleware);

  app.use(express.json({ limit: "1mb" }));

  app.post(
    "/validate-body",
    requireJson,
    validate(bodySchema),
    (_req, res) => {
      const data =
        getValidatedData<z.infer<typeof bodySchema>>(res);

      sendSuccess(res, data, 201);
    },
  );

  app.get(
    "/validate-query",
    validate(querySchema, "query"),
    (_req, res) => {
      const data =
        getValidatedData<z.infer<typeof querySchema>>(
          res,
          "query",
        );

      sendSuccess(res, data);
    },
  );

  app.get(
    "/validate-params/:id",
    validate(paramsSchema, "params"),
    (_req, res) => {
      const data =
        getValidatedData<z.infer<typeof paramsSchema>>(
          res,
          "params",
        );

      sendSuccess(res, data);
    },
  );

  app.get("/paginated", (_req, res) => {
    sendPaginated(
      res,
      [{ id: 1 }],
      {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    );
  });

  app.delete("/no-content", (_req, res) => {
    sendNoContent(res);
  });

  app.get("/error-without-details", (_req, res) => {
    sendError(
      res,
      404,
      "RESOURCE_NOT_FOUND",
      "Resource not found.",
    );
  });

  app.get("/application-error", () => {
    throw new AppError({
      statusCode: 409,
      code: "INSUFFICIENT_AVAILABILITY",
      message: "Quantity unavailable.",
    });
  });

  app.get("/unexpected-error", () => {
    throw new Error(
      "private-internal-test-value",
    );
  });

  app.get("/async-error", async () => {
    throw new Error(
      "private-async-test-value",
    );
  });

  app.get("/service-unavailable", () => {
    throw new AppError({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      message: "private-service-test-value",
      details: [
        {
          field: "internal",
          message: "private-detail-test-value",
        },
      ],
    });
  });

  app.get("/missing-validation", (_req, res) => {
    const data = getValidatedData(res);

    sendSuccess(res, data);
  });

  app.use(errorHandler);

  return app;
}

const api = request(createTestApp());

test("BE-I018: valid JSON body is accepted", async () => {
  const response = await api
    .post("/validate-body")
    .send({
      quantity: 5,
      name: "Cooked meals",
    })
    .expect(201);

  assert.deepEqual(response.body, {
    success: true,
    data: {
      quantity: 5,
      name: "Cooked meals",
    },
  });
});

test("BE-I019: validated data contains schema transformations", async () => {
  const response = await api
    .post("/validate-body")
    .send({
      quantity: 5,
      name: "  Cooked meals  ",
    })
    .expect(201);

  assert.equal(
    response.body.data.name,
    "Cooked meals",
  );
});

test("BE-I020: missing required fields are rejected", async () => {
  const response = await api
    .post("/validate-body")
    .send({ quantity: 5 })
    .expect(400);

  assert.equal(
    response.body.error.code,
    "VALIDATION_ERROR",
  );

  assert.ok(
    response.body.error.details.some(
      (detail: { field: string }) =>
        detail.field === "name",
    ),
  );
});

test("BE-I021: invalid quantity values are rejected", async () => {
  for (const quantity of [0, -1, 1.5, "5"]) {
    await api
      .post("/validate-body")
      .send({
        quantity,
        name: "Cooked meals",
      })
      .expect(400);
  }
});

test("BE-I022: unsupported body properties are rejected", async () => {
  await api
    .post("/validate-body")
    .send({
      quantity: 5,
      name: "Cooked meals",
      unexpectedProperty: true,
    })
    .expect(400);
});

test("BE-I023: validation errors omit submitted sensitive values", async () => {
  const response = await api
    .post("/validate-body")
    .send({
      quantity: "private-validation-test-value",
      name: "Cooked meals",
    })
    .expect(400);

  assert.doesNotMatch(
    JSON.stringify(response.body),
    /private-validation-test-value/,
  );
});

test("BE-I024: query defaults are applied", async () => {
  const response = await api
    .get("/validate-query")
    .expect(200);

  assert.deepEqual(response.body.data, {
    page: 1,
    limit: 20,
  });
});

test("BE-I025: query strings are converted to numbers", async () => {
  const response = await api
    .get("/validate-query?page=2&limit=50")
    .expect(200);

  assert.deepEqual(response.body.data, {
    page: 2,
    limit: 50,
  });
});

test("BE-I026: invalid pagination is rejected", async () => {
  for (const query of [
    "page=0",
    "page=abc",
    "limit=101",
    "limit=0",
  ]) {
    await api
      .get(`/validate-query?${query}`)
      .expect(400);
  }
});

test("BE-I027: valid route parameters are accepted", async () => {
  const id =
    "550e8400-e29b-41d4-a716-446655440000";

  const response = await api
    .get(`/validate-params/${id}`)
    .expect(200);

  assert.equal(response.body.data.id, id);
});

test("BE-I028: invalid route parameters are rejected", async () => {
  const response = await api
    .get("/validate-params/invalid-id")
    .expect(400);

  assert.equal(
    response.body.error.code,
    "VALIDATION_ERROR",
  );
});

test("BE-I029: unsupported content type returns 415", async () => {
  const response = await api
    .post("/validate-body")
    .set("Content-Type", "text/plain")
    .send("example")
    .expect(415);

  assert.equal(
    response.body.error.code,
    "UNSUPPORTED_MEDIA_TYPE",
  );
});

test("BE-I030: JSON content type with charset is accepted", async () => {
  await api
    .post("/validate-body")
    .set(
      "Content-Type",
      "application/json; charset=utf-8",
    )
    .send({
      quantity: 5,
      name: "Cooked meals",
    })
    .expect(201);
});

test("BE-I031: paginated responses follow the API contract", async () => {
  const response = await api
    .get("/paginated")
    .expect(200);

  assert.deepEqual(response.body, {
    success: true,
    data: [{ id: 1 }],
    meta: {
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    },
  });
});

test("BE-I032: HTTP 204 responses contain no body", async () => {
  const response = await api
    .delete("/no-content")
    .expect(204);

  assert.equal(response.text, "");
});

test("BE-I033: optional error details are omitted", async () => {
  const response = await api
    .get("/error-without-details")
    .expect(404);

  assert.equal(
    Object.hasOwn(response.body.error, "details"),
    false,
  );
});

test("BE-I034: typed business errors preserve status and code", async () => {
  const response = await api
    .get("/application-error")
    .expect(409);

  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: "INSUFFICIENT_AVAILABILITY",
      message: "Quantity unavailable.",
    },
  });
});

test("BE-I035: unexpected errors return a safe 500 response", async () => {
  const response = await api
    .get("/unexpected-error")
    .expect(500);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "INTERNAL_ERROR",
  );

  assert.doesNotMatch(
    JSON.stringify(response.body),
    /private-internal-test-value|stack/,
  );
});

test("BE-I036: asynchronous errors reach centralized handling", async () => {
  const response = await api
    .get("/async-error")
    .expect(500);

  assert.equal(
    response.body.error.code,
    "INTERNAL_ERROR",
  );

  assert.doesNotMatch(
    JSON.stringify(response.body),
    /private-async-test-value/,
  );
});

test("BE-I037: service errors hide internal messages and details", async () => {
  const response = await api
    .get("/service-unavailable")
    .expect(503);

  assert.equal(
    response.body.error.code,
    "SERVICE_UNAVAILABLE",
  );

  assert.equal(
    response.body.error.details,
    undefined,
  );

  assert.doesNotMatch(
    JSON.stringify(response.body),
    /private-service-test-value|private-detail-test-value/,
  );
});

test("BE-I038: missing validated data fails safely", async () => {
  const response = await api
    .get("/missing-validation")
    .expect(500);

  assert.equal(
    response.body.error.code,
    "INTERNAL_ERROR",
  );

  assert.doesNotMatch(
    JSON.stringify(response.body),
    /Validated request data is unavailable/,
  );
});

test("BE-I039: rate limiter allows requests within its limit", async () => {
  const app = express();

  app.use(
    createApiRateLimiter({
      windowMs: 60_000,
      limit: 2,
    }),
  );

  app.get("/", (_req, res) => {
    sendSuccess(res, { status: "ok" });
  });

  const client = request(app);

  await client.get("/").expect(200);
  await client.get("/").expect(200);
});

test("BE-I040: rate limiter rejects requests above its limit", async () => {
  const app = express();

  app.use(
    createApiRateLimiter({
      windowMs: 60_000,
      limit: 2,
    }),
  );

  app.get("/", (_req, res) => {
    sendSuccess(res, { status: "ok" });
  });

  const client = request(app);

  await client.get("/").expect(200);
  await client.get("/").expect(200);

  const response = await client
    .get("/")
    .expect(429);

  assert.deepEqual(response.body, {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message:
        "Too many requests. Please try again later.",
    },
  });

  assert.ok(response.headers["retry-after"]);
});
