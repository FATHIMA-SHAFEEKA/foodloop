import "../helpers/auth-test-environment.js";

const {
  connectTestDatabase,
  disconnectTestDatabase,
} = await import("../helpers/test-database.js");

try {
  await connectTestDatabase();
} finally {
  await disconnectTestDatabase();
}

process.env.HOST = "127.0.0.1";
process.env.PORT = "5501";
process.env.AUTH_ALLOWED_ORIGINS = "http://127.0.0.1:5517";
process.env.LOG_LEVEL = "warn";

if (
  process.env.NODE_ENV !== "test" ||
  process.env.DB_NAME !== "foodloop_test"
) {
  throw new Error("Unsafe E2E environment.");
}

await import("../../src/server.js");
