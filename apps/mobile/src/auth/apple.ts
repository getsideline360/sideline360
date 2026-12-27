/** 059: Apple's own sheet. The only file that loads `expo-apple-authentication`, and only in a build that has it. */
import { requireOptionalNativeModule } from "expo";
import type * as Apple from "expo-apple-authentication";

export type ProviderName = { first?: string; last?: string };

/** False in a build made without the native module: Apple is then not offered. */
export function appleModulePresent(): boolean {
  try {
    return !!requireOptionalNativeModule("ExpoAppleAuthentication");
  } catch {
    return false;
  }
}

/** The identity token for `hashedNonce`, or "cancelled". Apple gives the name only on a person's first authorisation. */
export async function getToken(
  hashedNonce: string,
): Promise<{ token: string; name?: ProviderName } | "cancelled"> {
  if (!appleModulePresent()) throw new Error("Sign in with Apple is not in this build");
  const AppleAuthentication = require("expo-apple-authentication") as typeof Apple;
  let credential: Apple.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return "cancelled";
    throw error;
  }
  if (!credential.identityToken) throw new Error("Apple returned no identity token");
  const first = credential.fullName?.givenName?.trim();
  const last = credential.fullName?.familyName?.trim();
  return {
    token: credential.identityToken,
    ...(first || last ? { name: { ...(first ? { first } : {}), ...(last ? { last } : {}) } } : {}),
  };
}
