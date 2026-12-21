import { beforeEach, describe, expect, it, vi } from "vitest";
import { recoverableClaim } from "../../src/features/claims/utils/pending-claim";
import { isRecoveryExpired } from "../../src/features/claims/utils/claim-recovery";

const user = "receiver-test";
const resource = "listing-test";
const key = "request-key-123456789";
const otherKey = "request-key-987654321";

const listingId = "11111111-1111-4111-8111-111111111111";

const input = {
  listingId,
  quantity: 3,
  acknowledged: true as const,
};

describe("M3 transaction recovery", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("M3-F001 clears recovery after success", async () => {
    const execute = vi.fn().mockResolvedValue({ success: true });

    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined, execute),
    ).resolves.toEqual({ success: true });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(sessionStorage.length).toBe(0);
  });

  it("M3-F002 preserves uncertain requests", async () => {
    const execute = vi.fn().mockRejectedValue(new Error("Network failure"));

    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined, execute),
    ).rejects.toThrow();

    expect(sessionStorage.length).toBe(1);
  });

  it("M3-F003 retries the original request", async () => {
    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined,
        async () => { throw new Error("Connection lost"); }),
    ).rejects.toThrow();

    const execute = vi.fn().mockResolvedValue("confirmed");

    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined, execute),
    ).resolves.toBe("confirmed");

    expect(execute).toHaveBeenCalledTimes(1);
    expect(sessionStorage.length).toBe(0);
  });

  it("M3-F004 rejects replacement keys", async () => {
    await expect(
      recoverableClaim(user, "collect", resource, key, undefined,
        async () => { throw new Error("Connection lost"); }),
    ).rejects.toThrow();

    const execute = vi.fn();

    await expect(
      recoverableClaim(user, "collect", resource, otherKey, undefined, execute),
    ).rejects.toThrow();

    expect(execute).not.toHaveBeenCalled();
  });

  it("M3-F005 preserves the original reservation quantity", async () => {
    await expect(
      recoverableClaim(user, "reserve", listingId, key, input,
        async () => { throw new Error("Connection lost"); }),
    ).rejects.toThrow();

    const execute = vi.fn();

    await expect(
      recoverableClaim(user, "reserve", listingId, key,
        { ...input, quantity: 4 }, execute),
    ).rejects.toThrow();

    expect(execute).not.toHaveBeenCalled();
  });

  it("M3-F006 isolates recovery between users", async () => {
    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined,
        async () => { throw new Error("Connection lost"); }),
    ).rejects.toThrow();

    await expect(
      recoverableClaim("another-user", "cancel", resource, otherKey,
        undefined, async () => "confirmed"),
    ).resolves.toBe("confirmed");

    expect(sessionStorage.length).toBe(1);
  });

  it("M3-F007 isolates recovery between operations", async () => {
    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined,
        async () => { throw new Error("Connection lost"); }),
    ).rejects.toThrow();

    await expect(
      recoverableClaim(user, "collect", resource, otherKey,
        undefined, async () => "confirmed"),
    ).resolves.toBe("confirmed");

    expect(sessionStorage.length).toBe(1);
  });

  it("M3-F008 prevents concurrent duplicate execution", async () => {
    let finish!: (value: string) => void;

    const first = recoverableClaim(
      user, "collect", resource, key, undefined,
      () => new Promise<string>((resolve) => { finish = resolve; }),
    );

    const duplicate = vi.fn();

    await expect(
      recoverableClaim(user, "collect", resource, key, undefined, duplicate),
    ).rejects.toThrow();

    expect(duplicate).not.toHaveBeenCalled();

    finish("confirmed");
    await expect(first).resolves.toBe("confirmed");
  });

  it("M3-F009 blocks requests without user identity", async () => {
    const execute = vi.fn();

    await expect(
      recoverableClaim("", "cancel", resource, key, undefined, execute),
    ).rejects.toThrow();

    expect(execute).not.toHaveBeenCalled();
  });

  it("M3-F010 blocks execution when storage fails", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });

    const execute = vi.fn();

    await expect(
      recoverableClaim(user, "cancel", resource, key, undefined, execute),
    ).rejects.toThrow();

    expect(execute).not.toHaveBeenCalled();
  });

  it("M3-F011 expires recovery at 24 hours", () => {
    const now = Date.now();

    expect(isRecoveryExpired({
      key,
      createdAt: now - 86400000,
    }, now)).toBe(true);
  });

  it("M3-F012 accepts an unexpired recovery request", () => {
    const now = Date.now();

    expect(isRecoveryExpired({
      key,
      createdAt: now - 1000,
    }, now)).toBe(false);
  });
});