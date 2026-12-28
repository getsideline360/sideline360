/** 059: provider sign-in (`@/auth/providers`): verified address only, hashed nonce, cancel, and which providers a build offers. */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { getToken as appleToken } from "@/auth/apple";
import { getToken as googleToken } from "@/auth/google";
import { providersAvailable, signInWithProvider } from "@/auth/providers";
import { classifyAuthError } from "@/auth/sign-in";
import { createFakeAuth, type FakeAuthImpl } from "../fake-api/auth";
import { harness } from "../fake-api/harness";
import { addIdTokenSignIn, idToken, sha256Hex } from "../provider-support";

jest.mock("@/auth/apple", () => ({ getToken: jest.fn(), appleModulePresent: () => true }), {
  virtual: true,
});
// As in a build that has Google's library.
jest.mock(
  "@/auth/google",
  () => ({ getToken: jest.fn(), GOOGLE_BUILT: true, googleModulePresent: () => true }),
  { virtual: true },
);
jest.mock("expo-crypto", () => require("../provider-support").cryptoWithDigest());

const IDS = { webClientId: "web.test", iosClientId: "ios.test" };
let mockExtra: Record<string, unknown> = {};
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));

type GetToken = typeof appleToken;
const apple = appleToken as jest.Mock<GetToken>;
const google = googleToken as jest.Mock<GetToken>;
const sheets = [
  ["apple", apple],
  ["google", google],
] as const;

let auth: FakeAuthImpl;
let os: { restore: () => void } | undefined;
const onPhone = (name: "ios" | "android") => {
  os = jest.replaceProperty(Platform, "OS", name);
};

beforeEach(() => {
  auth = createFakeAuth();
  auth.signedIn = false;
  harness.auth = auth;
  mockExtra = { appVariant: "dev", google: IDS };
  apple.mockReset();
  google.mockReset();
});
afterEach(() => {
  os?.restore();
  os = undefined;
});

describe.each(sheets)("[059] signing in with %s", (provider, sheet) => {
  it.each([
    ["false", { email_verified: false }],
    ['the string "false"', { email_verified: "false" }],
    ["missing", {}],
  ])("a token whose verified claim is %s never reaches Supabase", async (_name, claims) => {
    const calls = addIdTokenSignIn(auth.client);
    sheet.mockResolvedValue({ token: idToken(claims) });
    expect(await signInWithProvider(provider)).toEqual({ ok: false, reason: "unverified_email" });
    expect(calls).toEqual([]);
  });

  it.each([
    ["true", true],
    ['the string "true"', "true"],
  ])("a verified claim of %s is traded with Supabase", async (_name, verified) => {
    const calls = addIdTokenSignIn(auth.client);
    const token = idToken({ email_verified: verified });
    sheet.mockResolvedValue({ token });
    expect(await signInWithProvider(provider)).toMatchObject({ ok: true });
    expect(calls).toEqual([expect.objectContaining({ provider, token })]);
  });

  it("gives the sheet the SHA-256 of the nonce, Supabase the nonce itself, and a new one each time", async () => {
    const calls = addIdTokenSignIn(auth.client);
    sheet.mockResolvedValue({ token: idToken({ email_verified: true }) });
    await signInWithProvider(provider);
    await signInWithProvider(provider);
    const nonces = calls.map((c) => c.nonce ?? "");
    expect(sheet.mock.calls.map((c) => c[0])).toEqual(nonces.map(sha256Hex));
    expect(nonces[0]).not.toBe(nonces[1]);
    // 32 random bytes, however they are written down.
    expect(nonces[0]?.length).toBeGreaterThanOrEqual(32);
  });

  it("a cancelled sheet is `cancelled` and Supabase is not called", async () => {
    const calls = addIdTokenSignIn(auth.client);
    sheet.mockResolvedValue("cancelled");
    expect(await signInWithProvider(provider)).toEqual({ ok: false, reason: "cancelled" });
    expect(calls).toEqual([]);
  });

  it.each([
    [
      "unverified_email",
      new AuthApiError("Unverified email", 422, "provider_email_needs_verification"),
    ],
    ["network", new AuthRetryableFetchError("Network request failed", 0)],
  ])("Supabase's refusal comes back as %s", async (reason, error) => {
    addIdTokenSignIn(auth.client, error);
    sheet.mockResolvedValue({ token: idToken({ email_verified: true }) });
    expect(await signInWithProvider(provider)).toEqual({ ok: false, reason });
  });
});

describe("[059] the name Apple gives", () => {
  it("comes back with a successful sign-in", async () => {
    addIdTokenSignIn(auth.client);
    const name = { first: "Sarah", last: "Carter" };
    apple.mockResolvedValue({ token: idToken({ email_verified: "true" }), name });
    expect(await signInWithProvider("apple")).toEqual({ ok: true, name });
  });
});

describe("[059] classifyAuthError", () => {
  it("knows Supabase's unverified-address refusal", () => {
    const error = new AuthApiError("x", 422, "provider_email_needs_verification");
    expect(classifyAuthError(error)).toBe("unverified_email");
  });
});

describe("[059 A8] providers a build offers", () => {
  it.each([
    ["ios", "dev", IDS, ["apple", "google"]],
    ["ios", "dev", undefined, ["apple"]],
    ["android", "dev", IDS, ["google"]],
    ["android", "dev", undefined, []],
    ["ios", "personal", undefined, []],
  ] as const)("%s, %s variant, client IDs %j", (phone, appVariant, ids, expected) => {
    onPhone(phone);
    mockExtra = { appVariant, ...(ids ? { google: ids } : {}) };
    expect([...providersAvailable()].sort()).toEqual([...expected]);
  });
});
