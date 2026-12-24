import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "dotenv";

export const demoDatabase = "foodloop_demo";
export const demoDatabaseUser = "foodloop_demo_app";
export const demoOrigin = "http://127.0.0.1:5617";
export const demoDirectory = join(homedir(), "FoodLoop-demo");
const demoEnvPath = join(demoDirectory, "demo.env");

/** Load only an explicitly provisioned local demonstration environment. */
export function loadDemoEnvironment() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo commands cannot run in production.");
  }

  const input = parse(readFileSync(demoEnvPath, "utf8"));
  const allowed = new Set([
    "FOODLOOP_DEMO", "DEMO_DB_PASSWORD", "DEMO_ACCOUNT_PASSWORD",
    "PICKUP_ENCRYPTION_KEY", "PICKUP_DIGEST_KEY", "EMAIL_JOB_ENCRYPTION_KEY",
  ]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    throw new Error("Unexpected setting in local demonstration configuration.");
  }

  const dbPassword = input.DEMO_DB_PASSWORD;
  const accountPassword = input.DEMO_ACCOUNT_PASSWORD;
  const encryptionKey = input.PICKUP_ENCRYPTION_KEY;
  const digestKey = input.PICKUP_DIGEST_KEY;
  const emailKey = input.EMAIL_JOB_ENCRYPTION_KEY;
  const validHex = (value: string | undefined): value is string =>
    typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

  if (
    input.FOODLOOP_DEMO !== "local-only-v1" ||
    !validHex(dbPassword) ||
    !validHex(encryptionKey) ||
    !validHex(digestKey) ||
    !validHex(emailKey) ||
    new Set([dbPassword, encryptionKey, digestKey, emailKey]).size !== 4 ||
    typeof accountPassword !== "string" ||
    !/^Demo-[a-f0-9]{48}!$/.test(accountPassword)
  ) {
    throw new Error("Invalid local demonstration configuration.");
  }

  const url = `mysql://${demoDatabaseUser}:${dbPassword}@127.0.0.1:3306/${demoDatabase}`;

  // All values relevant to database routing, cookies, workers and image
  // storage are explicit. Subsequent dotenv/config imports read this file,
  // not the ordinary backend/.env.
  Object.assign(process.env, {
    DOTENV_CONFIG_PATH: demoEnvPath,
    DOTENV_CONFIG_OVERRIDE: "false",
    NODE_ENV: "development",
    HOST: "127.0.0.1",
    PORT: "5601",
    LOG_LEVEL: "warn",
    DB_HOST: "127.0.0.1",
    DB_PORT: "3306",
    DB_USER: demoDatabaseUser,
    DB_PASSWORD: dbPassword,
    DB_NAME: demoDatabase,
    DB_CONNECTION_LIMIT: "5",
    DATABASE_URL: url,
    AUTH_ALLOWED_ORIGINS: demoOrigin,
    APP_PUBLIC_ORIGIN: demoOrigin,
    PICKUP_ENCRYPTION_KEY: encryptionKey,
    PICKUP_DIGEST_KEY: digestKey,
    EMAIL_JOB_ENCRYPTION_KEY: emailKey,
    EMAIL_JOB_KEY_VERSION: "v1",
    IMAGE_STORAGE_DIRECTORY: join(demoDirectory, "listing-images"),
  });

  // Never use a configured development shadow database for demo commands.
  delete process.env.SHADOW_DATABASE_URL;

  return { url, accountPassword };
}

export function assertDemoDatabaseIdentity(rows: Array<{
  databaseName: string;
  databaseUser: string;
  timezone: string;
}>) {
  if (
    rows.length !== 1 ||
    rows[0]?.databaseName !== demoDatabase ||
    rows[0]?.databaseUser !== `${demoDatabaseUser}@127.0.0.1` ||
    rows[0]?.timezone !== "+00:00"
  ) {
    throw new Error("Local demonstration database identity check failed.");
  }
}
