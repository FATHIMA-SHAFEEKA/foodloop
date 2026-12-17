import assert from "node:assert/strict";
import { before, after, test } from "node:test";

import {
  authTestEnvironment,
} from "../helpers/auth-test-environment.js";

const {
  prisma,
  connectDatabase,
  disconnectDatabase,
} = await import(
  "../../src/database/prisma.js"
);

interface DatabaseIdentity {
  databaseName: string;
  databaseUser: string;
  timezone: string;
}

before(async () => {
  await connectDatabase();
});

after(async () => {
  await disconnectDatabase();
});

test("AUTH-I001: application uses the isolated test database", async () => {
  const rows = await prisma.$queryRaw<
    DatabaseIdentity[]
  >`
    SELECT
      DATABASE() AS databaseName,
      CURRENT_USER() AS databaseUser,
      @@session.time_zone AS timezone
  `;

  const identity = rows[0];

  assert.ok(identity);

  assert.equal(
    identity.databaseName,
    authTestEnvironment.database,
  );

  assert.equal(
    identity.databaseUser,
    "foodloop_tester@127.0.0.1",
  );

  assert.equal(
    identity.timezone,
    "+00:00",
  );
});

test("AUTH-I002: test environment is active", () => {
  assert.equal(
    process.env.NODE_ENV,
    "test",
  );

  assert.equal(
    process.env.DB_NAME,
    "foodloop_test",
  );

  assert.equal(
    process.env.DB_USER,
    "foodloop_tester",
  );
});