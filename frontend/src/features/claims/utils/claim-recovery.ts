export type ClaimOperation =
  | "reserve"
  | "cancel"
  | "collect";

export interface RecoveryRequest {
  key: string;
  createdAt: number;
}

const PREFIX = "foodloop:claim-recovery:v1:";

export const RECOVERY_LIFETIME_MS =
  24 * 60 * 60 * 1000;

const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

function storageKey(
  userId: string,
  operation: ClaimOperation,
  resourceId: string,
): string {
  return (
    PREFIX +
    encodeURIComponent(userId) +
    ":" +
    operation +
    ":" +
    encodeURIComponent(resourceId)
  );
}

export function isRecoveryExpired(
  request: RecoveryRequest,
  now = Date.now(),
): boolean {
  return (
    !Number.isFinite(request.createdAt) ||
    request.createdAt > now ||
    now - request.createdAt >= RECOVERY_LIFETIME_MS
  );
}

export function createRecoveryRequest(): RecoveryRequest {
  return {
    key: globalThis.crypto.randomUUID(),
    createdAt: Date.now(),
  };
}

export function readRecoveryRequest(
  userId: string,
  operation: ClaimOperation,
  resourceId: string,
): RecoveryRequest | null {
  if (!userId || !resourceId) {
    return null;
  }

  const raw = window.sessionStorage.getItem(
    storageKey(userId, operation, resourceId),
  );

  if (raw === null) {
    return null;
  }

  const value: unknown = JSON.parse(raw);

  if (
    typeof value !== "object" ||
    value === null ||
    !("key" in value) ||
    !("createdAt" in value) ||
    typeof value.key !== "string" ||
    !KEY_PATTERN.test(value.key) ||
    typeof value.createdAt !== "number" ||
    !Number.isFinite(value.createdAt)
  ) {
    throw new Error(
      "Stored recovery request is invalid. Check reservation status before continuing.",
    );
  }

  return {
    key: value.key,
    createdAt: value.createdAt,
  };
}

export function saveRecoveryRequest(
  userId: string,
  operation: ClaimOperation,
  resourceId: string,
  request: RecoveryRequest,
): void {
  if (
    !userId ||
    !resourceId ||
    !KEY_PATTERN.test(request.key) ||
    isRecoveryExpired(request)
  ) {
    throw new Error(
      "Unable to save a valid recovery request.",
    );
  }

  window.sessionStorage.setItem(
    storageKey(userId, operation, resourceId),
    JSON.stringify({
      key: request.key,
      createdAt: request.createdAt,
    }),
  );
}

export function clearRecoveryRequest(
  userId: string,
  operation: ClaimOperation,
  resourceId: string,
  expectedKey: string,
): void {
  const current = readRecoveryRequest(
    userId,
    operation,
    resourceId,
  );

  if (current?.key === expectedKey) {
    window.sessionStorage.removeItem(
      storageKey(userId, operation, resourceId),
    );
  }
}

export function clearUserRecoveryRequests(
  userId: string,
): void {
  if (!userId) {
    return;
  }

  const prefix =
    PREFIX + encodeURIComponent(userId) + ":";

  const keys: string[] = [];

  for (
    let index = 0;
    index < window.sessionStorage.length;
    index++
  ) {
    const key = window.sessionStorage.key(index);

    if (key?.startsWith(prefix)) {
      keys.push(key);
    }
  }

  for (const key of keys) {
    window.sessionStorage.removeItem(key);
  }
}
