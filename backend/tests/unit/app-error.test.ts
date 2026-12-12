
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AppError,
} from "../../src/errors/app-error.js";

test("BE-U011: application error extends Error", () => {
  const error = new AppError({
    statusCode: 404,
    code: "RESOURCE_NOT_FOUND",
    message: "Resource not found.",
  });

  assert.ok(error instanceof Error);
  assert.ok(error instanceof AppError);
  assert.equal(error.name, "AppError");
});

test("BE-U012: preserves error metadata", () => {
  const error = new AppError({
    statusCode: 409,
    code: "INSUFFICIENT_AVAILABILITY",
    message: "Quantity unavailable.",
  });

  assert.equal(error.statusCode, 409);
  assert.equal(
    error.code,
    "INSUFFICIENT_AVAILABILITY",
  );
  assert.equal(
    error.message,
    "Quantity unavailable.",
  );
});

test("BE-U013: preserves validation details", () => {
  const details = [
    {
      field: "quantity",
      message: "Invalid value.",
    },
  ];

  const error = new AppError({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message: "Invalid request.",
    details,
  });

  assert.deepEqual(error.details, details);
});

test("BE-U014: validation details are optional", () => {
  const error = new AppError({
    statusCode: 500,
    code: "INTERNAL_ERROR",
    message: "Internal failure.",
  });

  assert.equal(error.details, undefined);
});
