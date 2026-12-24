import test from "node:test";
import assert from "node:assert/strict";

import {
  readDatabaseTls,
  readTrustedProxyAddresses,
  readReleaseMigrationUrl,
} from "../../src/config/release.js";

import {
  parseEmailConfiguration,
} from "../../src/config/email.js";

test("REL-U011: no proxy trusted by default", () => {
  assert.equal(readTrustedProxyAddresses({}), false);
});

test("REL-U012: explicit proxy IP addresses are accepted", () => {
  assert.deepEqual(
    readTrustedProxyAddresses({
      TRUSTED_PROXY_ADDRESSES: "127.0.0.1, ::1, 127.0.0.1",
    }),
    ["127.0.0.1", "::1"],
  );
});

test("REL-U013: unsafe proxy configurations are rejected", () => {
  for (const value of ["true", "1", "*", "loopback", "example.test"]) {
    assert.throws(() =>
      readTrustedProxyAddresses({
        TRUSTED_PROXY_ADDRESSES: value,
      }),
    );
  }
});

test("REL-U014: production database TLS verifies certificates by default", () => {
  assert.equal(
    readDatabaseTls({}, true, "database.example.test"),
    true,
  );
});

test("REL-U015: local database exceptions require explicit loopback", () => {
  assert.equal(
    readDatabaseTls(
      { DB_TLS_MODE: "local-only" },
      true,
      "127.0.0.1",
    ),
    undefined,
  );
});

test("REL-U016: remote unencrypted database connections are rejected", () => {
  assert.throws(() =>
    readDatabaseTls(
      { DB_TLS_MODE: "local-only" },
      true,
      "database.example.test",
    ),
  );

  assert.throws(() =>
    readDatabaseTls(
      { DB_TLS_MODE: "default" },
      true,
      "database.example.test",
    ),
  );
});

test("REL-U017: unavailable CA certificate fails safely", () => {
  assert.throws(
    () => readDatabaseTls(
      {
        DB_TLS_MODE: "verify",
        DB_TLS_CA_FILE: "nonexistent-foodloop-ca.pem",
      },
      true,
      "database.example.test",
    ),
    /Unable to load database CA certificate/,
  );
});

const migrationEnvironment = {
  NODE_ENV: "production",
  FOODLOOP_RELEASE_DATABASE_NAME: "foodloop_release",
  FOODLOOP_RELEASE_DATABASE_URL:
    "mysql://release_migrator:fictional@127.0.0.1:3306/foodloop_release",
};

test("REL-U018: release migrations require production configuration", () => {
  assert.throws(() => readReleaseMigrationUrl({}));

  assert.throws(() =>
    readReleaseMigrationUrl({
      ...migrationEnvironment,
      NODE_ENV: "development",
    }),
  );
});

test("REL-U019: release migrations refuse development, test and demo databases", () => {
  for (const name of [
    "foodloop",
    "foodloop_test",
    "foodloop_demo",
    "foodloop_test_shadow",
  ]) {
    assert.throws(() =>
      readReleaseMigrationUrl({
        ...migrationEnvironment,
        FOODLOOP_RELEASE_DATABASE_NAME: name,
        FOODLOOP_RELEASE_DATABASE_URL:
          `mysql://migrator:fictional@127.0.0.1:3306/${name}`,
      }),
    );
  }
});

test("REL-U020: remote migrations require strict certificate verification", () => {
  const base =
    "mysql://migrator:fictional@database.example.test:3306/foodloop_release";

  assert.throws(() =>
    readReleaseMigrationUrl({
      ...migrationEnvironment,
      FOODLOOP_RELEASE_DATABASE_URL: base,
    }),
  );

  const secureUrl = `${base}?sslaccept=strict&sslcert=ca.pem`;

  assert.equal(
    readReleaseMigrationUrl({
      ...migrationEnvironment,
      FOODLOOP_RELEASE_DATABASE_URL: secureUrl,
    }),
    secureUrl,
  );
});

test("REL-U021: dedicated release identity is accepted and root refused", () => {
  assert.equal(
    readReleaseMigrationUrl(migrationEnvironment),
    migrationEnvironment.FOODLOOP_RELEASE_DATABASE_URL,
  );

  assert.throws(() =>
    readReleaseMigrationUrl({
      ...migrationEnvironment,
      FOODLOOP_RELEASE_DATABASE_URL:
        "mysql://root:fictional@127.0.0.1:3306/foodloop_release",
    }),
  );
});

test("REL-U022: production SMTP requires implicit TLS or STARTTLS", () => {
  const input = {
    NODE_ENV: "production",
    APP_PUBLIC_ORIGIN: "https://foodloop.example.test",
    SMTP_HOST: "mail.example.test",
    SMTP_USER: "foodloop@example.test",
    SMTP_PASSWORD: "fictional",
    EMAIL_FROM: "foodloop@example.test",
  };

  const implicit = parseEmailConfiguration({
    ...input,
    SMTP_PORT: "465",
  }, true);

  assert.equal(implicit.smtp?.secure, true);
  assert.equal(implicit.smtp?.requireTLS, false);

  const startTls = parseEmailConfiguration({
    ...input,
    SMTP_PORT: "587",
  }, true);

  assert.equal(startTls.smtp?.secure, false);
  assert.equal(startTls.smtp?.requireTLS, true);
});
