/** 059: what the provider sign-in tests share: a crypto double with real SHA-256, fake identity tokens and `signInWithIdToken`. */
import { createHash } from "node:crypto";
import * as crypto from "./fake-api/mocks/expo-crypto";

export const sha256Hex = (s: string): string => createHash("sha256").update(s).digest("hex");

/** The shared `expo-crypto` double plus `digestStringAsync`, done for real. */
export function cryptoWithDigest() {
  return {
    ...crypto,
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    CryptoEncoding: { HEX: "hex", BASE64: "base64" },
    digestStringAsync: async (_a: string, data: string, o?: { encoding?: "hex" | "base64" }) => {
      const hex = sha256Hex(data);
      return o?.encoding === "base64" ? Buffer.from(hex, "hex").toString("base64") : hex;
    },
  };
}

const part = (value: unknown) =>
  Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** An unsigned-looking identity token carrying these claims. */
export const idToken = (claims: Record<string, unknown>): string =>
  `${part({ alg: "RS256", typ: "JWT" })}.${part({ sub: "provider-subject", email: "alice.rivera@example.test", ...claims })}.signature`;

export type IdTokenCall = { provider: string; token: string; nonce?: string };

type Client = Record<string, unknown>;

/** Adds `signInWithIdToken` to the fake auth. It signs in as the code screen would; `refuse` answers with that error instead. */
export function addIdTokenSignIn(client: Client, refuse?: unknown): IdTokenCall[] {
  const calls: IdTokenCall[] = [];
  client.signInWithIdToken = async (params: IdTokenCall) => {
    calls.push(params);
    if (refuse) return { data: { user: null, session: null }, error: refuse };
    const verify = client.verifyOtp as (p: { token_hash: string }) => Promise<unknown>;
    return verify({ token_hash: "provider" });
  };
  return calls;
}
