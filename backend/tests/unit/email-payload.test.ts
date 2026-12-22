import assert from "node:assert/strict";
import {
  randomBytes,
  randomUUID,
} from "node:crypto";

import { test } from "node:test";

import {
  generateAccountToken,
} from "../../src/modules/auth/account-token.service.js";

import {
  createEmailPayloadCipher,
  type EmailPayloadContext,
} from "../../src/modules/email/email-payload.crypto.js";

const context: EmailPayloadContext = {
  jobId: randomUUID(),
  accountTokenId: randomUUID(),
  userId: randomUUID(),
  recipientEmail: "queue-test@example.test",
  purpose: "PASSWORD_RESET",
};

const cipher = createEmailPayloadCipher(
  randomBytes(32).toString("hex"),
);

test("SEC-Q-U001: encrypted payload round trip", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  assert.equal(
    cipher.decrypt(encrypted, context, "v1"),
    token,
  );

  assert.equal(
    Buffer.from(encrypted).includes(
      Buffer.from(token),
    ),
    false,
  );
});

test("SEC-Q-U002: encryption uses independent nonces", () => {
  const { token } = generateAccountToken();

  const first = cipher.encrypt(token, context);
  const second = cipher.encrypt(token, context);

  assert.notDeepEqual(first, second);
});

test("SEC-Q-U003: modified encrypted payload is rejected", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  encrypted[12] = (encrypted[12] ?? 0) ^ 1;

  assert.throws(() =>
    cipher.decrypt(encrypted, context, "v1"),
  );
});

test("SEC-Q-U004: payload cannot be moved to another job", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  assert.throws(() =>
    cipher.decrypt(
      encrypted,
      {
        ...context,
        jobId: randomUUID(),
      },
      "v1",
    ),
  );
});

test("SEC-Q-U005: wrong encryption key is rejected", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  const otherCipher = createEmailPayloadCipher(
    randomBytes(32).toString("hex"),
  );

  assert.throws(() =>
    otherCipher.decrypt(
      encrypted,
      context,
      "v1",
    ),
  );
});

test("SEC-Q-U006: unsupported key version is rejected", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  assert.throws(() =>
    cipher.decrypt(encrypted, context, "v2"),
  );
});

test("SEC-Q-U007: invalid key configuration is rejected", () => {
  assert.throws(() =>
    createEmailPayloadCipher("invalid"),
  );

  assert.throws(() =>
    createEmailPayloadCipher(
      randomBytes(32).toString("hex"),
      "invalid version",
    ),
  );
});

test("SEC-Q-U008: modified recipient and purpose are rejected", () => {
  const { token } = generateAccountToken();

  const encrypted = cipher.encrypt(token, context);

  assert.throws(() =>
    cipher.decrypt(
      encrypted,
      {
        ...context,
        recipientEmail: "other@example.test",
      },
      "v1",
    ),
  );

  assert.throws(() =>
    cipher.decrypt(
      encrypted,
      {
        ...context,
        purpose: "EMAIL_VERIFICATION",
      },
      "v1",
    ),
  );
});
