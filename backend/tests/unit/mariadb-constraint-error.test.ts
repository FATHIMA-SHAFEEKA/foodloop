import test from "node:test";
import assert from "node:assert/strict";

import {
  isMariaDbCheckConstraintError,
} from "../helpers/mariadb-constraint-error.js";

function createDatabaseError(
  constraint: string,
  table: string,
  code = "4025",
  database = "foodloop_test",
): Error {
  const error = new Error(
    "Database error. Code: `" + code +
    "`. Message: `CONSTRAINT `" + constraint +
    "` failed for `" + database + "`.`" + table + "``",
  );

  error.name = "PrismaClientKnownRequestError";

  return error;
}

test("COMPAT-U001: recognizes the nine named MariaDB check constraints", () => {
  const cases = [
    ["chk_listing_positive_quantity", "food_listings"],
    ["chk_listing_inventory_balance", "food_listings"],
    ["chk_listing_terminal_inventory", "food_listings"],
    ["chk_listing_completed_inventory", "food_listings"],
    ["chk_listing_active_inventory", "food_listings"],
    ["chk_listing_coordinates", "food_listings"],
    ["chk_listing_pickup_deadline", "food_listings"],
    ["chk_claim_positive_quantity", "claims"],
    ["chk_collection_positive_quantity", "collections"],
  ] as const;

  for (const [constraint, table] of cases) {
    assert.equal(
      isMariaDbCheckConstraintError(
        createDatabaseError(constraint, table),
      ),
      true,
      constraint,
    );
  }
});

test("COMPAT-U002: refuses unrelated database error codes", () => {
  assert.equal(
    isMariaDbCheckConstraintError(
      createDatabaseError(
        "chk_listing_positive_quantity",
        "food_listings",
        "1062",
      ),
    ),
    false,
  );
});

test("COMPAT-U003: refuses unknown database constraints", () => {
  assert.equal(
    isMariaDbCheckConstraintError(
      createDatabaseError(
        "chk_unknown_constraint",
        "food_listings",
      ),
    ),
    false,
  );
});

test("COMPAT-U004: refuses incorrect constraint-table combinations", () => {
  assert.equal(
    isMariaDbCheckConstraintError(
      createDatabaseError(
        "chk_listing_positive_quantity",
        "claims",
      ),
    ),
    false,
  );
});

test("COMPAT-U005: refuses non-test database identities", () => {
  assert.equal(
    isMariaDbCheckConstraintError(
      createDatabaseError(
        "chk_listing_positive_quantity",
        "food_listings",
        "4025",
        "foodloop_release",
      ),
    ),
    false,
  );
});

test("COMPAT-U006: refuses ordinary and malformed errors", () => {
  for (const error of [
    undefined,
    null,
    "4025",
    new Error("CONSTRAINT failed"),
    new Error(
      createDatabaseError(
        "chk_listing_positive_quantity",
        "food_listings",
      ).message,
    ),
  ]) {
    assert.equal(
      isMariaDbCheckConstraintError(error),
      false,
    );
  }
});
