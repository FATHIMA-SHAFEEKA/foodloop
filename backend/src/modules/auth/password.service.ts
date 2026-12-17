import argon2 from "argon2";

import { authConfig } from "../../config/auth.js";

export async function hashPassword(
  password: string,
): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: authConfig.passwordHash.memoryCost,
    timeCost: authConfig.passwordHash.timeCost,
    parallelism: authConfig.passwordHash.parallelism,
  });
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  if (!passwordHash.startsWith("$argon2id$")) {
    return false;
  }

  try {
    return await argon2.verify(
      passwordHash,
      password,
    );
  } catch {
    return false;
  }
}