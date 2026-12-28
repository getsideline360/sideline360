/** 059: the Apple and Google buttons on the sign-in screen, and the hidden-address notice on profile setup. */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Platform } from "react-native";
import SignIn from "@/app/(auth)/sign-in";
import Profile from "@/app/(onboarding)/profile";
import { getToken as appleToken } from "@/auth/apple";
import { getToken as googleToken } from "@/auth/google";
import { newApi, press } from "../_support";
import type { FakeAuthImpl } from "../fake-api/auth";
import { newUserMe } from "../fixtures";
import { addIdTokenSignIn, idToken } from "../provider-support";
import { renderApp } from "../render";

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

let os: { restore: () => void } | undefined;
const onPhone = (name: "ios" | "android") => {
  os = jest.replaceProperty(Platform, "OS", name);
};

beforeEach(() => {
  mockExtra = { appVariant: "dev", google: IDS };
  apple.mockReset();
  google.mockReset();
  onPhone("ios");
});
afterEach(() => {
  os?.restore();
});

const signedOut = (world: Parameters<typeof newApi>[0] = {}) => newApi(world, { signedIn: false });

describe("[059 A8] which buttons the sign-in screen shows", () => {
  it.each([
    ["ios", "dev", IDS, true, true],
    ["ios", "dev", undefined, true, false],
    ["android", "dev", IDS, false, true],
    ["android", "dev", undefined, false, false],
    ["ios", "personal", undefined, false, false],
  ] as const)(
    "%s, %s variant, client IDs %j",
    async (phone, appVariant, ids, hasApple, hasGoogle) => {
      os?.restore();
      onPhone(phone);
      mockExtra = { appVariant, ...(ids ? { google: ids } : {}) };
      const r = await renderApp(<SignIn />, { api: signedOut() });
      expect(r.queryByTestId("sign-in-apple") !== null).toBe(hasApple);
      expect(r.queryByTestId("sign-in-google") !== null).toBe(hasGoogle);
      // The email code stays on every build.
      expect(r.queryByTestId("sign-in-submit")).not.toBeNull();
    },
  );
});

describe.each([
  ["apple", apple],
  ["google", google],
] as const)("[059] the %s button", (provider, sheet) => {
  const button = `sign-in-${provider}`;
  const succeed = () => sheet.mockResolvedValue({ token: idToken({ email_verified: true }) });

  it("A6: cancelling the sheet stays on sign-in and says nothing", async () => {
    const api = signedOut();
    const calls = addIdTokenSignIn((api.auth as FakeAuthImpl).client);
    sheet.mockResolvedValue("cancelled");
    const r = await renderApp(<SignIn />, { api });
    await press(r, button);
    expect(sheet).toHaveBeenCalled();
    expect(calls).toEqual([]);
    expect(r.queryByTestId("sign-in-error")).toBeNull();
    expect(r.queryByTestId("sign-in-notice")).toBeNull();
    expect(r.queryByTestId("banner-retry")).toBeNull();
    expect(r.router.lastHref()).toBeNull();
  });

  it("A1, A2: a new person goes to profile setup", async () => {
    const api = signedOut({ me: newUserMe });
    const calls = addIdTokenSignIn((api.auth as FakeAuthImpl).client);
    succeed();
    const r = await renderApp(<SignIn />, { api });
    await press(r, button);
    expect(calls).toEqual([expect.objectContaining({ provider })]);
    expect(r.router.lastHref()).toMatch(/profile/);
  });

  it("A1, A2: a returning person goes to the entry route", async () => {
    const api = signedOut();
    addIdTokenSignIn((api.auth as FakeAuthImpl).client);
    succeed();
    const r = await renderApp(<SignIn />, { api });
    await press(r, button);
    expect(r.router.lastHref()).toBe("/");
  });
});

describe("[059 A4] profile setup and a hidden address", () => {
  const profileFor = async (email: string) => {
    const api = newApi({ me: newUserMe });
    (api.auth as FakeAuthImpl).setEmail(email);
    return renderApp(<Profile />, { api });
  };

  it("tells someone signed in with Apple's relay address", async () => {
    const r = await profileFor("abc123@privaterelay.appleid.com");
    expect(r.queryByTestId("profile-relay-notice")).not.toBeNull();
  });

  it("says nothing for an ordinary address", async () => {
    const r = await profileFor("alice.rivera@example.test");
    expect(r.queryByTestId("profile-relay-notice")).toBeNull();
  });
});
