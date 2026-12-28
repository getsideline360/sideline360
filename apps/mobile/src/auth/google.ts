/** 059: Google's own sheet. The only file that loads `react-native-nitro-google-signin`, and only in a build that has it. */
import Constants from "expo-constants";
import { TurboModuleRegistry } from "react-native";
import type * as Google from "react-native-nitro-google-signin";
import type * as Nitro from "react-native-nitro-modules";
import type { ProviderName } from "./apple";

/** This build's code can sign in with Google; it is offered only with client IDs and the native module. */
export const GOOGLE_BUILT: boolean = true;

/** False in a build made without the native module. Asked first without loading the library, which throws without it. */
export function googleModulePresent(): boolean {
  try {
    if (!TurboModuleRegistry.get("NitroModules")) return false;
    const { NitroModules } = require("react-native-nitro-modules") as typeof Nitro;
    return NitroModules.hasHybridObject("NitroGoogleSignin");
  } catch {
    return false;
  }
}

/** The identity token carrying `hashedNonce`, or "cancelled". Asks for the identity only: no scopes, no offline access. */
export async function getToken(
  hashedNonce: string,
): Promise<{ token: string; name?: ProviderName } | "cancelled"> {
  const ids = Constants.expoConfig?.extra?.google as
    | { webClientId?: string; iosClientId?: string }
    | undefined;
  if (!ids?.webClientId || !googleModulePresent()) throw new Error("Google is not configured");
  const { GoogleOneTapSignIn } = require("react-native-nitro-google-signin") as typeof Google;
  // Every attempt: the library takes the nonce here.
  GoogleOneTapSignIn.configure({
    webClientId: ids.webClientId,
    iosClientId: ids.iosClientId ?? null,
    nonce: hashedNonce,
    offlineAccess: false,
  });
  let response: Google.OneTapResponse;
  try {
    // Always the interactive sheet: the quieter calls can hand back an earlier token, with an earlier nonce.
    response = await GoogleOneTapSignIn.presentExplicitSignIn();
  } catch (error) {
    if ((error as { code?: string }).code === "SIGN_IN_CANCELLED") return "cancelled";
    throw error;
  }
  if (response.type === "cancelled") return "cancelled";
  const token = response.type === "success" ? response.data?.idToken : undefined;
  // Drop the library's own copy of the token whether or not one came back. On Android it still keeps the account's
  // email, name and Google id, encrypted in the app's private storage, until the app's data is cleared (ADR 0034).
  try {
    await GoogleOneTapSignIn.signOut();
  } catch {
    // The token, if any, is good either way.
  }
  if (!token) throw new Error("Google returned no identity token");
  return { token };
}
