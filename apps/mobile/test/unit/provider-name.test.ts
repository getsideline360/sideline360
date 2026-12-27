/** 059: Apple's name is offered to profile setup only for the address it came with, and is forgotten after saving. */
import { describe, expect, it } from "@jest/globals";
import { clearProviderName, providerNameFor, setProviderName } from "@/onboarding/prefill";

describe("[059] the name Apple gives, held for profile setup", () => {
  it("is offered for the address it came with, and no other", () => {
    setProviderName("sarah@example.test", { first: "Sarah", last: "Carter" });
    expect(providerNameFor("Sarah@example.test")).toEqual({
      firstName: "Sarah",
      lastName: "Carter",
    });
    expect(providerNameFor("other@example.test")).toBeNull();
    expect(providerNameFor(null)).toBeNull();
  });

  it("is gone once cleared", () => {
    setProviderName("sarah@example.test", { first: "Sarah" });
    clearProviderName();
    expect(providerNameFor("sarah@example.test")).toBeNull();
  });
});
