import assert from "node:assert/strict";
import { test } from "node:test";

import {
  generateSessionToken,
} from "../../src/modules/auth/session.service.js";

import {
  generateCsrfToken,
  verifyCsrfToken,
} from "../../src/modules/auth/csrf.service.js";

const sessionToken = generateSessionToken();

const anotherSessionToken =
  generateSessionToken();

test(
  "AUTH-U029: generates a valid CSRF token",
  () => {
    const token = generateCsrfToken(sessionToken);

    assert.match(token, /^[a-f0-9]{64}$/);
  },
);

test(
  "AUTH-U030: CSRF token differs from session token",
  () => {
    const token = generateCsrfToken(sessionToken);

    assert.notEqual(token, sessionToken);
  },
);

test(
  "AUTH-U031: same session produces the same CSRF token",
  () => {
    assert.equal(
      generateCsrfToken(sessionToken),
      generateCsrfToken(sessionToken),
    );
  },
);

test(
  "AUTH-U032: different sessions produce different CSRF tokens",
  () => {
    assert.notEqual(
      generateCsrfToken(sessionToken),
      generateCsrfToken(anotherSessionToken),
    );
  },
);

test(
  "AUTH-U033: accepts the correct CSRF token",
  () => {
    assert.equal(
      verifyCsrfToken(
        sessionToken,
        generateCsrfToken(sessionToken),
      ),
      true,
    );
  },
);

test(
  "AUTH-U034: rejects an incorrect CSRF token",
  () => {
    const validToken =
      generateCsrfToken(sessionToken);

    const replacement =
      validToken[0] === "a" ? "b" : "a";

    const incorrectToken =
      replacement + validToken.slice(1);

    assert.equal(
      verifyCsrfToken(
        sessionToken,
        incorrectToken,
      ),
      false,
    );
  },
);

test(
  "AUTH-U035: rejects a CSRF token from another session",
  () => {
    assert.equal(
      verifyCsrfToken(
        sessionToken,
        generateCsrfToken(anotherSessionToken),
      ),
      false,
    );
  },
);

test(
  "AUTH-U036: rejects missing CSRF tokens",
  () => {
    for (const value of [
      undefined,
      null,
      "",
    ]) {
      assert.equal(
        verifyCsrfToken(sessionToken, value),
        false,
      );
    }
  },
);

test(
  "AUTH-U037: rejects malformed CSRF tokens",
  () => {
    for (const value of [
      "invalid",
      "a".repeat(63),
      "a".repeat(65),
      "z".repeat(64),
      123,
      {},
    ]) {
      assert.equal(
        verifyCsrfToken(sessionToken, value),
        false,
      );
    }
  },
);

test(
  "AUTH-U038: rejects invalid session tokens",
  () => {
    const csrfToken =
      generateCsrfToken(sessionToken);

    for (const value of [
      undefined,
      null,
      "",
      "invalid-session",
      123,
    ]) {
      assert.equal(
        verifyCsrfToken(value, csrfToken),
        false,
      );
    }
  },
);

test(
  "AUTH-U039: rejects CSRF generation for invalid sessions",
  () => {
    assert.throws(
      () => generateCsrfToken("invalid-session"),
      /Invalid session token/,
    );
  },
);