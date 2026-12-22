import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

import {
  isAccountToken,
} from "../auth/account-token.service.js";

export type EmailPayloadContext = {
  jobId: string;
  accountTokenId: string;
  userId: string;
  recipientEmail: string;
  purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET";
};

const algorithm = "aes-256-gcm";
const nonceLength = 12;
const tagLength = 16;
const maximumPayloadLength = 2048;

function invalidPayload(): Error {
  return new Error("Invalid encrypted email payload.");
}

function additionalData(
  context: EmailPayloadContext,
  keyVersion: string,
): Buffer {
  return Buffer.from(
    JSON.stringify([
      "foodloop-account-email-v1",
      keyVersion,
      context.jobId,
      context.accountTokenId,
      context.userId,
      context.recipientEmail,
      context.purpose,
    ]),
    "utf8",
  );
}

export function createEmailPayloadCipher(
  keyHex: string,
  keyVersion = "v1",
) {
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error(
      "Invalid email queue encryption key configuration.",
    );
  }

  if (!/^[A-Za-z0-9_-]{1,32}$/.test(keyVersion)) {
    throw new Error(
      "Invalid email queue key version configuration.",
    );
  }

  const key = Buffer.from(keyHex, "hex");

  function encrypt(
    token: string,
    context: EmailPayloadContext,
  ): Uint8Array<ArrayBuffer> {
    if (!isAccountToken(token)) {
      throw invalidPayload();
    }

    const nonce = randomBytes(nonceLength);

    const cipher = createCipheriv(
      algorithm,
      key,
      nonce,
      { authTagLength: tagLength },
    );

    cipher.setAAD(
      additionalData(context, keyVersion),
    );

    const ciphertext = Buffer.concat([
      cipher.update(token, "utf8"),
      cipher.final(),
    ]);

    const result = Buffer.concat([
      nonce,
      cipher.getAuthTag(),
      ciphertext,
    ]);

    if (result.length > maximumPayloadLength) {
      throw invalidPayload();
    }

    return new Uint8Array(result);
  }

  function decrypt(
    payload: Uint8Array,
    context: EmailPayloadContext,
    storedKeyVersion: string,
  ): string {
    if (
      storedKeyVersion !== keyVersion ||
      payload.length <= nonceLength + tagLength ||
      payload.length > maximumPayloadLength
    ) {
      throw invalidPayload();
    }

    try {
      const bytes = Buffer.from(payload);

      const nonce = bytes.subarray(
        0,
        nonceLength,
      );

      const tag = bytes.subarray(
        nonceLength,
        nonceLength + tagLength,
      );

      const ciphertext = bytes.subarray(
        nonceLength + tagLength,
      );

      const decipher = createDecipheriv(
        algorithm,
        key,
        nonce,
        { authTagLength: tagLength },
      );

      decipher.setAAD(
        additionalData(context, keyVersion),
      );

      decipher.setAuthTag(tag);

      const token = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString("utf8");

      if (!isAccountToken(token)) {
        throw invalidPayload();
      }

      return token;
    } catch {
      throw invalidPayload();
    }
  }

  return {
    keyVersion,
    encrypt,
    decrypt,
  };
}

export type EmailPayloadCipher =
  ReturnType<typeof createEmailPayloadCipher>;

export function loadEmailPayloadCipher() {
  return createEmailPayloadCipher(
    process.env.EMAIL_JOB_ENCRYPTION_KEY ?? "",
    process.env.EMAIL_JOB_KEY_VERSION ?? "v1",
  );
}
