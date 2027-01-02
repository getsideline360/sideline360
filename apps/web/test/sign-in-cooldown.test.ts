import { describe, expect, it } from "vitest";
import {
  cooldownLabel,
  cooldownRemainingMs,
  isCooldownActive,
  RESEND_COOLDOWN_MS,
} from "../src/lib/sign-in-cooldown";

describe("resend cooldown", () => {
  it("uses a 60 second wait", () => {
    expect(RESEND_COOLDOWN_MS).toBe(60_000);
  });

  it("is active until 60 seconds have passed", () => {
    const started = 1_000_000;
    expect(isCooldownActive(started, started + 59_000)).toBe(true);
    expect(cooldownRemainingMs(started, started + 59_000)).toBe(1_000);
    expect(isCooldownActive(started, started + 60_000)).toBe(false);
    expect(cooldownRemainingMs(started, started + 60_000)).toBe(0);
  });

  it("formats the remaining wait as m:ss", () => {
    expect(cooldownLabel(60_000)).toBe("1:00");
    expect(cooldownLabel(45_000)).toBe("0:45");
    expect(cooldownLabel(1_000)).toBe("0:01");
    expect(cooldownLabel(0)).toBe("0:00");
  });
});
