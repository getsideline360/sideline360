/**
 * 059: Google's sheet. Not built yet: the owner has to choose the library and supply the client IDs. No build configures
 * `extra.google`, so `providersAvailable()` never offers Google and nothing calls this.
 */
import type { ProviderName } from "./apple";

/** Turn on in the build that adds Google's library; until then Google is not offered, whatever the config says. */
export const GOOGLE_BUILT: boolean = false;

export async function getToken(
  _hashedNonce: string,
): Promise<{ token: string; name?: ProviderName } | "cancelled"> {
  throw new Error("Google sign-in is not configured");
}
