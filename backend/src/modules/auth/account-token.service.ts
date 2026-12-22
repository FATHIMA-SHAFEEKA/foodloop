import {
  createHash,
  randomBytes,
} from "node:crypto";

export const accountTokenConfig = Object.freeze({
  passwordResetLifetimeMs: 30 * 60 * 1000,
  emailVerificationLifetimeMs: 24 * 60 * 60 * 1000,
  tokenBytes: 32,
});

export function isAccountToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(value)
  );
}

export function hashAccountToken(token: string): string {
  if (!isAccountToken(token)) {
    throw new Error("Invalid account token format.");
  }

  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export function generateAccountToken() {
  const token = randomBytes(
    accountTokenConfig.tokenBytes,
  ).toString("base64url");

  return {
    token,
    tokenHash: hashAccountToken(token),
  };
}

export function isAccountTokenUsable(
  record: {
    expiresAt: Date;
    consumedAt: Date | null;
    invalidatedAt: Date | null;
  },
  now: Date,
): boolean {
  return (
    record.consumedAt === null &&
    record.invalidatedAt === null &&
    record.expiresAt.getTime() > now.getTime()
  );
}