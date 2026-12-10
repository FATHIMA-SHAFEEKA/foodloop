
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../src/generated/prisma/client.js";

const result = config({
  path: ".env.test",
  override: true,
});

if (result.error) {
  throw new Error("Unable to load .env.test.");
}

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value || value.trim() === "") {
    throw new Error(`Missing test environment variable: ${name}`);
  }

  return value;
}

const host = requiredEnv("DB_HOST");
const port = Number(requiredEnv("DB_PORT"));
const user = requiredEnv("DB_USER");
const password = requiredEnv("DB_PASSWORD");
const database = requiredEnv("DB_NAME");

if (
  process.env.NODE_ENV !== "test" ||
  host !== "127.0.0.1" ||
  port !== 3306 ||
  user !== "foodloop_tester" ||
  database !== "foodloop_test"
) {
  throw new Error(
    "Unsafe database configuration. Tests may only access foodloop_test.",
  );
}

const adapter = new PrismaMariaDb({
  host,
  port,
  user,
  password,
  database,
  connectionLimit: 5,
  timezone: "+00:00",
});

export const testPrisma = new PrismaClient({
  adapter,
});

type DatabaseInformation = {
  databaseName: string;
  databaseUser: string;
  sessionTimezone: string;
};

export async function connectTestDatabase(): Promise<void> {
  await testPrisma.$connect();

  const result = await testPrisma.$queryRaw<
    DatabaseInformation[]
  >`
    SELECT
      DATABASE() AS databaseName,
      CURRENT_USER() AS databaseUser,
      @@session.time_zone AS sessionTimezone
  `;

  const connection = result[0];

  if (
    !connection ||
    connection.databaseName !== "foodloop_test" ||
    connection.databaseUser !== "foodloop_tester@127.0.0.1" ||
    connection.sessionTimezone !== "+00:00"
  ) {
    await testPrisma.$disconnect();

    throw new Error(
      "Test database connection safety verification failed.",
    );
  }
}

export async function disconnectTestDatabase(): Promise<void> {
  await testPrisma.$disconnect();
}
