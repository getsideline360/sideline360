/** 059: signing out forgets the name Apple gave, so it never waits in memory for a later sign-in. */
import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@/auth/supabase", () => ({
  getAuth: () => ({ signOut: async () => ({ error: null }) }),
}));

import { signOut } from "@/auth/session";
import { providerNameFor, setProviderName } from "@/onboarding/prefill";

describe("[059] the name Apple gives and sign-out", () => {
  it("is forgotten once sign-out has worked", async () => {
    setProviderName("sarah@example.test", { first: "Sarah", last: "Carter" });
    await signOut("local");
    expect(providerNameFor("sarah@example.test")).toBeNull();
  });
});
