import { describe, expect, it } from "vitest";
import {
  clearLock,
  isLockActive,
  LOCK_MS,
  type LockStore,
  lockRemainingMs,
  readLockStarted,
  writeLockStarted,
} from "../src/lib/sign-in-lock";

function memoryStore(): LockStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe("sign-in lock", () => {
  it("uses a 10 minute wait", () => {
    expect(LOCK_MS).toBe(600_000);
  });

  it("stays active until 10 minutes have passed", () => {
    const started = 1_000_000;
    expect(isLockActive(started, started + 599_000)).toBe(true);
    expect(lockRemainingMs(started, started + 599_000)).toBe(1_000);
    expect(isLockActive(started, started + 600_000)).toBe(false);
    expect(lockRemainingMs(started, started + 600_000)).toBe(0);
  });

  it("keeps a lock on the original email after the address is changed", () => {
    const store = memoryStore();
    writeLockStarted("Admin@OakridgeYouth.org", 50, store);
    expect(readLockStarted("admin@oakridgeyouth.org", store)).toBe(50);
    expect(readLockStarted("other@example.com", store)).toBeNull();
    clearLock("admin@oakridgeyouth.org", store);
    expect(readLockStarted("admin@oakridgeyouth.org", store)).toBeNull();
  });
});
