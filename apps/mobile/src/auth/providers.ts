/**
 * 059: sign in with Apple or Google. The phone's own sheet gives an identity token, which Supabase trades for an ordinary
 * session. Tokens, nonces, addresses and names are never logged.
 */
import Constants from "expo-constants";
import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytesAsync } from "expo-crypto";
import { Platform } from "react-native";
import { appleModulePresent, getToken as appleToken, type ProviderName } from "@/auth/apple";
import { GOOGLE_BUILT, googleModulePresent, getToken as googleToken } from "@/auth/google";
import { setProviderName } from "@/onboarding/prefill";
import { type AuthFailure, classifyAuthError } from "./sign-in";
import { getAuth } from "./supabase";

export type Provider = "apple" | "google";
export type ProviderResult =
  | { ok: true; name?: ProviderName }
  | { ok: false; reason: "cancelled" | "unverified_email" | AuthFailure };

/** The providers this build can offer. An empty list shows no buttons. */
export function providersAvailable(): Provider[] {
  const extra = Constants.expoConfig?.extra as
    | { appVariant?: string; google?: { webClientId?: string; iosClientId?: string } }
    | undefined;
  const providers: Provider[] = [];
  // A free "personal" team cannot sign the Apple entitlement; Apple on Android would need a web flow.
  if (Platform.OS === "ios" && extra?.appVariant !== "personal" && appleModulePresent())
    providers.push("apple");
  const google = extra?.google;
  // On iPhone never Google without Apple beside it (App Review 4.8).
  const besideApple =
    Platform.OS !== "ios" || (providers.includes("apple") && !!google?.iosClientId);
  if (GOOGLE_BUILT && google?.webClientId && besideApple && googleModulePresent())
    providers.push("google");
  return providers;
}

/** The token's own word on the address. Supabase checks the signature; this only decides whether to send it at all. */
function emailVerified(token: string): boolean {
  try {
    const payload = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="))) as {
      email_verified?: unknown;
    };
    return claims.email_verified === true || claims.email_verified === "true";
  } catch {
    return false;
  }
}

export async function signInWithProvider(provider: Provider): Promise<ProviderResult> {
  try {
    const bytes = await getRandomBytesAsync(32);
    const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
    const sheet = await (provider === "apple" ? appleToken : googleToken)(hashed);
    if (sheet === "cancelled") return { ok: false, reason: "cancelled" };
    // Refused here: Supabase would leave an empty account behind for an unverified address.
    if (!emailVerified(sheet.token)) return { ok: false, reason: "unverified_email" };
    const { data, error } = await getAuth().signInWithIdToken({
      provider,
      token: sheet.token,
      nonce,
    });
    if (error) return { ok: false, reason: classifyAuthError(error) };
    if (!sheet.name) return { ok: true };
    setProviderName(data.user?.email ?? null, sheet.name);
    return { ok: true, name: sheet.name };
  } catch (error) {
    return { ok: false, reason: classifyAuthError(error) };
  }
}
