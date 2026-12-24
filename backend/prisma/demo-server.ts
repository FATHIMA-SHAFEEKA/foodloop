import { assertDemoDatabaseIdentity, loadDemoEnvironment } from "./demo-environment.js";

loadDemoEnvironment();
const { prisma, connectDatabase, disconnectDatabase } =
  await import("../src/database/prisma.js");

try {
  await connectDatabase();
  assertDemoDatabaseIdentity(await prisma.$queryRaw<Array<{
    databaseName: string;
    databaseUser: string;
    timezone: string;
  }>>`
    SELECT DATABASE() AS databaseName,
      CURRENT_USER() AS databaseUser,
      @@session.time_zone AS timezone
  `);
  if (await prisma.user.count() === 0) {
    throw new Error("Seed the demonstration database before starting the API.");
  }
  console.log("Local demo database verified. API: http://127.0.0.1:5601");
} finally {
  await disconnectDatabase();
}

await import("../src/server.js");
