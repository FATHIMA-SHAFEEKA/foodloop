import { config } from "dotenv";

const result = config({
  path: ".env.test",
  override: true,
});

if (result.error) {
  throw new Error(
    "Unable to load authentication test environment.",
  );
}

const requiredVariables = [
  "NODE_ENV",
  "DATABASE_URL",
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
] as const;

for (const name of requiredVariables) {
  const value = result.parsed?.[name];

  if (value === undefined || value.trim() === "") {
    throw new Error(
      `Missing required test environment variable: ${name}`,
    );
  }
}

if (
  process.env.NODE_ENV !== "test" ||
  process.env.DB_HOST !== "127.0.0.1" ||
  process.env.DB_PORT !== "3306" ||
  process.env.DB_USER !== "foodloop_tester" ||
  process.env.DB_NAME !== "foodloop_test"
) {
  throw new Error(
    "Authentication tests may only use the local test database.",
  );
}

const databaseUrl = new URL(
  process.env.DATABASE_URL!,
);

if (
  databaseUrl.protocol !== "mysql:" ||
  databaseUrl.hostname !== "127.0.0.1" ||
  databaseUrl.port !== "3306" ||
  databaseUrl.username !== "foodloop_tester" ||
  databaseUrl.pathname !== "/foodloop_test"
) {
  throw new Error(
    "Invalid authentication test database URL.",
  );
}

export const authTestEnvironment = Object.freeze({
  database: "foodloop_test",
  username: "foodloop_tester",
  host: "127.0.0.1",
  port: 3306,
});