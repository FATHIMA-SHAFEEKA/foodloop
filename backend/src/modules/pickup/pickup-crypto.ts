import "dotenv/config";

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

export const PICKUP_KEY_VERSION = "v1";

const CODE_PATTERN = /^[0-9]{6}$/;
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;

function readKey(name: string): Buffer {
  const value = process.env[name];

  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new Error(`Missing or invalid pickup key: ${name}`);
  }

  return Buffer.from(value, "hex");
}

function associatedData(claimId: string): Buffer {
  return Buffer.from(
    `foodloop:pickup:${PICKUP_KEY_VERSION}:${claimId}`,
    "utf8",
  );
}

export function generatePickupCode(): string {
  return randomInt(0, 1000000)
    .toString()
    .padStart(6, "0");
}

export function digestPickupCode(
  claimId: string,
  code: string,
): string {
  if (!CODE_PATTERN.test(code)) {
    throw new Error("Invalid pickup code format.");
  }

  return createHmac(
    "sha256",
    readKey("PICKUP_DIGEST_KEY"),
  )
    .update(associatedData(claimId))
    .update(":")
    .update(code)
    .digest("hex");
}

export function matchesPickupCode(
  claimId: string,
  code: string,
  expectedDigest: string,
): boolean {
  if (
    !CODE_PATTERN.test(code) ||
    !/^[a-f0-9]{64}$/.test(expectedDigest)
  ) {
    return false;
  }

  const actual = Buffer.from(
    digestPickupCode(claimId, code),
    "hex",
  );

  const expected = Buffer.from(expectedDigest, "hex");

  return timingSafeEqual(actual, expected);
}

export function encryptPickupCode(
  claimId: string,
  code: string,
): Buffer {
  if (!CODE_PATTERN.test(code)) {
    throw new Error("Invalid pickup code format.");
  }

  const nonce = randomBytes(NONCE_LENGTH);

  const cipher = createCipheriv(
    "aes-256-gcm",
    readKey("PICKUP_ENCRYPTION_KEY"),
    nonce,
  );

  cipher.setAAD(associatedData(claimId));

  const ciphertext = Buffer.concat([
    cipher.update(code, "utf8"),
    cipher.final(),
  ]);

  return Buffer.concat([
    nonce,
    cipher.getAuthTag(),
    ciphertext,
  ]);
}

export function decryptPickupCode(
  claimId: string,
  encrypted: Uint8Array,
  keyVersion: string,
): string {
  if (keyVersion !== PICKUP_KEY_VERSION) {
    throw new Error("Unsupported pickup key version.");
  }

  const data = Buffer.from(encrypted);

  if (data.length !== NONCE_LENGTH + TAG_LENGTH + 6) {
    throw new Error("Invalid encrypted pickup credential.");
  }

  const nonce = data.subarray(0, NONCE_LENGTH);

  const tag = data.subarray(
    NONCE_LENGTH,
    NONCE_LENGTH + TAG_LENGTH,
  );

  const ciphertext = data.subarray(
    NONCE_LENGTH + TAG_LENGTH,
  );

  const decipher = createDecipheriv(
    "aes-256-gcm",
    readKey("PICKUP_ENCRYPTION_KEY"),
    nonce,
  );

  decipher.setAAD(associatedData(claimId));
  decipher.setAuthTag(tag);

  const code = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");

  if (!CODE_PATTERN.test(code)) {
    throw new Error("Invalid decrypted pickup credential.");
  }

  return code;
}

export function createPickupCredential(
  claimId: string,
) {
  const code = generatePickupCode();

  return {
    codeHash: digestPickupCode(claimId, code),
    codeCiphertext: encryptPickupCode(claimId, code),
    keyVersion: PICKUP_KEY_VERSION,
  };
}
