/** 059: what the sign-in screen does when a provider sign-in does not succeed, and what it forgets when one does. */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { Platform } from "react-native";
import SignIn from "@/app/(auth)/sign-in";
import { getToken as appleToken } from "@/auth/apple";
import { accountDraftFor, setAccountDraft } from "@/onboarding/accountDraft";
import { providerNameFor } from "@/onboarding/prefill";
import { newApi, press } from "../_support";
import type { FakeAuthImpl } from "../fake-api/auth";
import { addIdTokenSignIn, idToken } from "../provider-support";
import { renderApp } from "../render";

jest.mock("@/auth/apple", () => ({ getToken: jest.fn(), appleModulePresent: () => true }), {
  virtual: true,
});
jest.mock("expo-crypto", () => require("../provider-support").cryptoWithDigest());
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: { appVariant: "dev" } } },
}));

const apple = appleToken as jest.Mock<typeof appleToken>;
const EMAIL = "alice.rivera@example.test";
const DRAFT = { firstName: "Alice", lastName: "Rivera", phone: "4155552671" };
let os: { restore: () => void };

beforeEach(() => {
  apple.mockReset();
  apple.mockResolvedValue({ token: idToken({ email_verified: true }), name: { first: "Al" } });
  os = jest.replaceProperty(Platform, "OS", "ios");
});
afterEach(() => {
  os.restore();
});

const open = async (refuse?: unknown) => {
  const api = newApi({}, { signedIn: false });
  addIdTokenSignIn((api.auth as FakeAuthImpl).client, refuse);
  const r = await renderApp(<SignIn />, { api });
  // After the screen is up: being signed out forgets drafts.
  setAccountDraft(EMAIL, DRAFT);
  return r;
};

describe("[059] a provider sign-in that fails", () => {
  it("offline: the banner, whose Retry asks the provider again", async () => {
    const r = await open(new AuthRetryableFetchError("Network request failed", 0));
    await press(r, "sign-in-apple");
    expect(r.queryByTestId("sign-in-notice")).toBeNull();
    await press(r, "banner-retry");
    expect(apple).toHaveBeenCalledTimes(2);
    expect(accountDraftFor(EMAIL)).toEqual(DRAFT);
  });

  it("rate limited: the email path's error line", async () => {
    const r = await open(new AuthApiError("x", 429, "over_request_rate_limit"));
    await press(r, "sign-in-apple");
    expect(r.queryByTestId("sign-in-error")).not.toBeNull();
    expect(r.queryByTestId("sign-in-notice")).toBeNull();
  });

  it("anything else: a notice that is announced", async () => {
    const r = await open(new AuthApiError("x", 500, "unexpected_failure"));
    await press(r, "sign-in-apple");
    expect(r.byTestId("sign-in-notice").props.accessibilityRole).toBe("alert");
  });

  it("cancelled: what was typed on create account is kept", async () => {
    apple.mockResolvedValue("cancelled");
    const r = await open();
    await press(r, "sign-in-apple");
    expect(accountDraftFor(EMAIL)).toEqual(DRAFT);
  });
});

describe("[059] a provider sign-in that succeeds", () => {
  it("drops the create-account draft and keeps Apple's name", async () => {
    const r = await open();
    await press(r, "sign-in-apple");
    expect(accountDraftFor(EMAIL)).toBeNull();
    expect(providerNameFor(EMAIL)).toEqual({ firstName: "Al", lastName: "" });
  });
});
