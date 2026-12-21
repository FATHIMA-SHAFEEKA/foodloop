import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  PICKUP_KEY_VERSION,
  generatePickupCode,
  digestPickupCode,
  matchesPickupCode,
  encryptPickupCode,
  decryptPickupCode,
  createPickupCredential,
} from "../../src/modules/pickup/pickup-crypto.js";

process.env.PICKUP_ENCRYPTION_KEY =
  randomBytes(32).toString("hex");

process.env.PICKUP_DIGEST_KEY =
  randomBytes(32).toString("hex");

test("M3-U013: generated pickup codes contain six digits", () => {
  for (let index = 0; index < 100; index++) {
    assert.match(
      generatePickupCode(),
      /^[0-9]{6}$/,
    );
  }
});

test("M3-U014: pickup digest is deterministic", () => {
  const claimId = randomUUID();

  const first = digestPickupCode(
    claimId,
    "012345",
  );

  const second = digestPickupCode(
    claimId,
    "012345",
  );

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first, second);
});

test("M3-U015: pickup digest is bound to the reservation", () => {
  const first = digestPickupCode(
    randomUUID(),
    "012345",
  );

  const second = digestPickupCode(
    randomUUID(),
    "012345",
  );

  assert.notEqual(first, second);
});

test("M3-U016: only the correct pickup code matches", () => {
  const claimId = randomUUID();

  const digest = digestPickupCode(
    claimId,
    "012345",
  );

  assert.equal(
    matchesPickupCode(
      claimId,
      "012345",
      digest,
    ),
    true,
  );

  assert.equal(
    matchesPickupCode(
      claimId,
      "012346",
      digest,
    ),
    false,
  );
});

test("M3-U017: encryption round trip preserves leading zeros", () => {
  const claimId = randomUUID();
  const code = "000123";

  const encrypted = encryptPickupCode(
    claimId,
    code,
  );

  assert.equal(
    decryptPickupCode(
      claimId,
      encrypted,
      PICKUP_KEY_VERSION,
    ),
    code,
  );
});

test("M3-U018: repeated encryption uses different nonces", () => {
  const claimId = randomUUID();

  const first = encryptPickupCode(
    claimId,
    "012345",
  );

  const second = encryptPickupCode(
    claimId,
    "012345",
  );

  assert.notDeepEqual(first, second);
});

test("M3-U019: modified ciphertext is rejected", () => {
  const claimId = randomUUID();

  const encrypted = Buffer.from(
    encryptPickupCode(
      claimId,
      "012345",
    ),
  );

  const index = encrypted.length - 1;

  encrypted[index] = encrypted[index]! ^ 1;

  assert.throws(() => {
    decryptPickupCode(
      claimId,
      encrypted,
      PICKUP_KEY_VERSION,
    );
  });
});

test("M3-U020: ciphertext cannot be transferred to another reservation", () => {
  const encrypted = encryptPickupCode(
    randomUUID(),
    "012345",
  );

  assert.throws(() => {
    decryptPickupCode(
      randomUUID(),
      encrypted,
      PICKUP_KEY_VERSION,
    );
  });
});

test("M3-U021: malformed credentials and unsupported versions are rejected", () => {
  const claimId = randomUUID();

  for (const code of [
    "",
    "12345",
    "1234567",
    "abcdef",
  ]) {
    assert.throws(() => {
      digestPickupCode(claimId, code);
    });

    assert.throws(() => {
      encryptPickupCode(claimId, code);
    });

    assert.equal(
      matchesPickupCode(
        claimId,
        code,
        "a".repeat(64),
      ),
      false,
    );
  }

  assert.throws(() => {
    decryptPickupCode(
      claimId,
      new Uint8Array(5),
      PICKUP_KEY_VERSION,
    );
  });

  assert.throws(() => {
    decryptPickupCode(
      claimId,
      encryptPickupCode(
        claimId,
        "012345",
      ),
      "unsupported-version",
    );
  });
});

test("M3-U022: generated credentials have matching encrypted code and digest", () => {
  const claimId = randomUUID();

  const credential =
    createPickupCredential(claimId);

  assert.equal(
    credential.keyVersion,
    PICKUP_KEY_VERSION,
  );

  const code = decryptPickupCode(
    claimId,
    credential.codeCiphertext,
    credential.keyVersion,
  );

  assert.match(code, /^[0-9]{6}$/);

  assert.equal(
    matchesPickupCode(
      claimId,
      code,
      credential.codeHash,
    ),
    true,
  );

  assert.equal(
    Object.hasOwn(credential, "code"),
    false,
  );
});
