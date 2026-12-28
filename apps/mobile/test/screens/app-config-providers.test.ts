/** 059: the Apple entitlement and Google client IDs, by build variant. `APP_VARIANT` is read when the config file loads. */
import { describe, expect, it, jest } from "@jest/globals";
import type { ConfigContext, ExpoConfig } from "expo/config";

function configFor(variant: string | undefined): ExpoConfig {
  const before = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    let config: ExpoConfig | undefined;
    jest.isolateModules(() => {
      const build = (require("../../app.config") as { default: (c: ConfigContext) => ExpoConfig })
        .default;
      config = build({ config: {} } as unknown as ConfigContext);
    });
    if (!config) throw new Error("no config");
    return config;
  } finally {
    if (before === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = before;
  }
}

describe("[059] Sign in with Apple entitlement", () => {
  it.each(["dev", "e2e", "beta", undefined])("is asked for on the %s variant", (variant) => {
    expect(configFor(variant).ios?.usesAppleSignIn).toBe(true);
  });

  it("is not asked for on the personal variant (a free team cannot sign it)", () => {
    expect(configFor("personal").ios?.usesAppleSignIn).toBeFalsy();
  });
});

describe("[059 A8] Google client IDs", () => {
  it.each(["e2e", "personal"])("are absent from the %s variant", (variant) => {
    expect(configFor(variant).extra?.google).toBeUndefined();
  });
});

describe("[059] Google sign-in by client IDs in the environment", () => {
  const PLUGIN = "react-native-nitro-google-signin";
  const withIds = (variant: string, ids: { web?: string; ios?: string }) => {
    const before = { ...process.env };
    delete process.env.GOOGLE_WEB_CLIENT_ID;
    delete process.env.GOOGLE_IOS_CLIENT_ID;
    if (ids.web) process.env.GOOGLE_WEB_CLIENT_ID = ids.web;
    if (ids.ios) process.env.GOOGLE_IOS_CLIENT_ID = ids.ios;
    try {
      const config = configFor(variant);
      const plugin = config.plugins?.find((p) => Array.isArray(p) && p[0] === PLUGIN);
      return { google: config.extra?.google, plugin };
    } finally {
      process.env = before;
    }
  };
  const IDS = { web: "1-web.apps.googleusercontent.com", ios: "1-ios.apps.googleusercontent.com" };

  it("adds nothing when they are unset", () => {
    expect(withIds("beta", {})).toEqual({ google: undefined, plugin: undefined });
  });

  it("adds the IDs and the plugin with the reversed iOS client ID", () => {
    expect(withIds("beta", IDS)).toEqual({
      google: { webClientId: IDS.web, iosClientId: IDS.ios },
      plugin: [PLUGIN, { iosUrlScheme: "com.googleusercontent.apps.1-ios" }],
    });
  });

  it.each(["e2e", "personal"])("adds nothing to the %s variant", (variant) => {
    expect(withIds(variant, IDS)).toEqual({ google: undefined, plugin: undefined });
  });
});
