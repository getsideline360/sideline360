/** 059: what a build really offers (the real `apple.ts` and `google.ts`, the latter with no native module), and reading the token with a strict decoder. */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Platform } from "react-native";
import { providersAvailable, signInWithProvider } from "@/auth/providers";
import { createFakeAuth } from "../fake-api/auth";
import { harness } from "../fake-api/harness";
import { addIdTokenSignIn, idToken } from "../provider-support";

let mockNative: object | null = null;
let mockToken = "";
jest.mock("expo", () => {
  const real = jest.requireActual<Record<string, unknown>>("expo");
  return { ...real, requireOptionalNativeModule: () => mockNative };
});
jest.mock("expo-apple-authentication", () => ({
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  signInAsync: async () => ({ identityToken: mockToken, fullName: null }),
}));
jest.mock("expo-crypto", () => require("../provider-support").cryptoWithDigest());
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: { appVariant: "dev", google: { webClientId: "web.test", iosClientId: "ios.test" } },
    },
  },
}));

let os: { restore: () => void };
let decoder: { mockRestore: () => void };

beforeEach(() => {
  mockNative = {};
  os = jest.replaceProperty(Platform, "OS", "ios");
  // Node's `atob` accepts unpadded input; a phone's may not.
  decoder = jest.spyOn(globalThis, "atob").mockImplementation((input: string) => {
    if (input.length % 4 !== 0) throw new Error("unpadded");
    return Buffer.from(input, "base64").toString("latin1");
  });
});
afterEach(() => {
  os.restore();
  decoder.mockRestore();
});

describe("[059] what this build offers", () => {
  it("offers Apple only when the native module is there, and not Google without its module", () => {
    expect(providersAvailable()).toEqual(["apple"]);
    mockNative = null;
    expect(providersAvailable()).toEqual([]);
  });
});

describe("[059] a token payload of any length is read", () => {
  // Unpadded base64 leaves a remainder of 0, 2 or 3 by four (never 1).
  const tokens = ["", "x", "xx"].map((pad) => idToken({ email_verified: true, pad }));

  it("covers every remainder", () => {
    expect(new Set(tokens.map((t) => (t.split(".")[1]?.length ?? 0) % 4))).toEqual(
      new Set([0, 2, 3]),
    );
  });

  it.each(tokens.map((t, i) => [i, t] as const))("payload %i", async (_i, token) => {
    const auth = createFakeAuth();
    harness.auth = auth;
    addIdTokenSignIn(auth.client);
    mockToken = token;
    expect(await signInWithProvider("apple")).toEqual({ ok: true });
  });
});
