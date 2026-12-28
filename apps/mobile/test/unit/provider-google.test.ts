/** 059: Google's sheet through the real `google.ts`, with the native library stood in for, and Google only beside Apple. */
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Platform, TurboModuleRegistry } from "react-native";
import { getToken, googleModulePresent } from "@/auth/google";
import { providersAvailable } from "@/auth/providers";

type Response = { type: string; data: { idToken: string } | null };
let mockResponse: () => Promise<Response>;
let mockApple: object | null = {};
const mockConfigure = jest.fn<(params: Record<string, unknown>) => void>();
const mockSignOut = jest.fn(async () => undefined);

jest.mock("react-native-nitro-modules", () => ({
  NitroModules: { hasHybridObject: () => true },
}));
jest.mock("react-native-nitro-google-signin", () => ({
  GoogleOneTapSignIn: {
    configure: (params: Record<string, unknown>) => mockConfigure(params),
    presentExplicitSignIn: () => mockResponse(),
    signOut: () => mockSignOut(),
  },
}));
jest.mock("expo", () => {
  const real = jest.requireActual<Record<string, unknown>>("expo");
  return { ...real, requireOptionalNativeModule: () => mockApple };
});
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
let registry: { mockRestore: () => void };

beforeEach(() => {
  mockApple = {};
  mockConfigure.mockClear();
  mockSignOut.mockClear();
  mockResponse = async () => ({ type: "success", data: { idToken: "the-token" } });
  os = jest.replaceProperty(Platform, "OS", "ios");
  registry = jest.spyOn(TurboModuleRegistry, "get").mockReturnValue({} as never);
});
afterEach(() => {
  os.restore();
  registry.mockRestore();
});

describe("[059] Google's sheet", () => {
  it("is given the hashed nonce and the client IDs, and returns the identity token", async () => {
    expect(await getToken("hashed-nonce")).toEqual({ token: "the-token" });
    expect(mockConfigure).toHaveBeenCalledWith(
      expect.objectContaining({
        nonce: "hashed-nonce",
        webClientId: "web.test",
        iosClientId: "ios.test",
        offlineAccess: false,
      }),
    );
    expect(mockConfigure.mock.calls[0]?.[0]).not.toHaveProperty("scopes");
  });

  it("closed by the person is `cancelled`, however the library says it", async () => {
    mockResponse = async () => ({ type: "cancelled", data: null });
    expect(await getToken("n")).toBe("cancelled");
    mockResponse = async () => {
      throw Object.assign(new Error("x"), { code: "SIGN_IN_CANCELLED" });
    };
    expect(await getToken("n")).toBe("cancelled");
  });

  it("throws for anything else", async () => {
    mockResponse = async () => ({ type: "noSavedCredentialFound", data: null });
    await expect(getToken("n")).rejects.toThrow();
    mockResponse = async () => {
      throw Object.assign(new Error("x"), { code: "DEVELOPER_ERROR" });
    };
    await expect(getToken("n")).rejects.toThrow();
  });

  it("is absent without the native module", () => {
    expect(googleModulePresent()).toBe(true);
    registry.mockRestore();
    registry = jest.spyOn(TurboModuleRegistry, "get").mockReturnValue(null);
    expect(googleModulePresent()).toBe(false);
  });
});

describe("[059] App Review 4.8", () => {
  it("on iPhone, Google is offered only beside Apple", () => {
    expect(providersAvailable()).toEqual(["apple", "google"]);
    mockApple = null;
    expect(providersAvailable()).toEqual([]);
  });

  it("on Android, Google stands alone", () => {
    os.restore();
    os = jest.replaceProperty(Platform, "OS", "android");
    mockApple = null;
    expect(providersAvailable()).toEqual(["google"]);
  });
});
