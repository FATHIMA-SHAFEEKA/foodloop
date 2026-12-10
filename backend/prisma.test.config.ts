import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

const result = config({
  path: ".env.test",
  override: true,
});

if (result.error) {
  throw new Error("Unable to load .env.test.");
}

const databaseUrl = env("DATABASE_URL");
const parsedUrl = new URL(databaseUrl);

if (
  process.env.NODE_ENV !== "test" ||
  parsedUrl.protocol !== "mysql:" ||
  parsedUrl.pathname !== "/foodloop_test" ||
  parsedUrl.hostname !== "127.0.0.1" ||
  parsedUrl.port !== "3306" ||
  parsedUrl.username !== "foodloop_tester"
) {
  throw new Error(
    "Test migrations may only target the local foodloop_test database.",
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",

  migrations: {
    path: "prisma/migrations",
  },

  datasource: {
    url: databaseUrl,
  },
});