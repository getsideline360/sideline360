/** 059 A4: recognising Apple's "Hide My Email" address. */
import { describe, expect, it } from "@jest/globals";
import { isRelayAddress } from "@/onboarding/prefill";

describe("[059 A4] isRelayAddress", () => {
  it("is true for Apple's relay address", () => {
    expect(isRelayAddress("abc123@privaterelay.appleid.com")).toBe(true);
  });

  it("is false for other addresses, including ones that only mention the relay", () => {
    expect(isRelayAddress("alice.rivera@example.test")).toBe(false);
    expect(isRelayAddress("alice@appleid.com")).toBe(false);
    expect(isRelayAddress("privaterelay.appleid.com@example.test")).toBe(false);
  });
});
