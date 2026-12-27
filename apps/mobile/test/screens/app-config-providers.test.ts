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
