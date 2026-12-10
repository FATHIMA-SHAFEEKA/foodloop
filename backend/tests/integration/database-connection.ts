import assert from "node:assert/strict";

import {
  prisma,
  connectDatabase,
  disconnectDatabase,
} from "../../src/database/prisma.js";

type ConnectionInformation = {
  databaseName: string;
  databaseUser: string;
  sessionTimezone: string;
  sqlMode: string;
};

async function main(): Promise<void> {
  try {
    await connectDatabase();

    const result = await prisma.$queryRaw<
      ConnectionInformation[]
    >`
      SELECT
        DATABASE() AS databaseName,
        CURRENT_USER() AS databaseUser,
        @@session.time_zone AS sessionTimezone,
        @@session.sql_mode AS sqlMode
    `;

    const connection = result[0];

    assert.ok(
      connection,
      "Database connection information is missing.",
    );

    console.table(connection);

    assert.equal(
      connection.databaseName,
      "foodloop_dev",
    );

    assert.equal(
      connection.databaseUser,
      "foodloop_app@127.0.0.1",
    );

    assert.equal(
      connection.sessionTimezone,
      "+00:00",
    );

    assert.ok(
      connection.sqlMode.includes("STRICT_TRANS_TABLES") ||
        connection.sqlMode.includes("STRICT_ALL_TABLES"),
      "Strict SQL mode is not enabled.",
    );

    const categoryCount = await prisma.category.count();

    console.log("Category count:", categoryCount);

    console.log(
      "PASS: Runtime database connection verified.",
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("FAIL: Database connection test.", error);

  process.exitCode = 1;
});