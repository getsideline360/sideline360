import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLock,
  isLockActive,
  LOCK_MS,
  lockRemainingMs,
  readLockStarted,
  resetLocksForTests,
  writeLockStarted,
} from "../src/lib/sign-in-lock";

describe("sign-in lock", () => {
  beforeEach(() => {
    resetLocksForTests();
  });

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
    writeLockStarted("Admin@OakridgeYouth.org", 50);
    expect(readLockStarted("admin@oakridgeyouth.org")).toBe(50);
    expect(readLockStarted("other@example.com")).toBeNull();
    clearLock("admin@oakridgeyouth.org");
    expect(readLockStarted("admin@oakridgeyouth.org")).toBeNull();
  });

  it("does not write the lock or the email to browser storage", () => {
    expect("sessionStorage" in globalThis ? sessionStorage.getItem("sm-signin-lock") : null).toBe(
      null,
    );
    writeLockStarted("admin@oakridgeyouth.org", 50);
    if ("sessionStorage" in globalThis) {
      expect(sessionStorage.getItem("sm-signin-lock")).toBeNull();
      expect(JSON.stringify(sessionStorage)).not.toContain("admin@oakridgeyouth.org");
    }
    if ("localStorage" in globalThis) {
      expect(JSON.stringify(localStorage)).not.toContain("admin@oakridgeyouth.org");
    }
  });
});
