# 0034. Sign in with Apple and Google

- Status: Accepted (2026-12-25, 059 plan gate; library chosen by the owner 2026-12-27; takes effect when 059 merges)
- Date: 2026-12-27
- Feature: specs/059-apple-google-sign-in
- Amends: [0004](0004-authentication.md) (email code was the only way to sign in); related: [0025](0025-invites-bound-to-sign-in-email.md), [0026](0026-no-admin-second-sign-in-step.md)

## Context

- Sign-in was by email code or link only (ADR 0004). The restyled sign-in screen showed Apple and Google
  buttons that did nothing.
- Every invite is bound to a sign-in email (ADR 0025).
- Principle IX: each outside service that receives personal data is listed in an ADR with exactly what it
  receives and why.

## Decision

- **Native sheets, Supabase session.** The app asks Apple (`expo-apple-authentication`, iPhone only) or Google
  (`react-native-nitro-google-signin`, iPhone and Android) for an identity token carrying the SHA-256 of a
  one-time nonce, and exchanges it with Supabase `signInWithIdToken`, sending the plain nonce. Supabase's nonce
  check stays on for both. No browser redirect, no provider token stored by us. The session is an ordinary
  Supabase session: storage, the session check, sign-out, the 30-day limit and Face ID unlock are ADR 0004's.
- **Email code stays**, and is the only way on builds that cannot offer a provider.
- **One person, one account, by verified email.** A provider sign-in whose verified email equals an existing
  user's email is that user (Supabase's identity linking). We never merge accounts in our own code and never
  match on name or phone.
- **Unverified addresses are refused by the app first.** Supabase refuses them too, but leaves an empty user row
  and may email the address, so the app reads the token's `email_verified` and never sends such a token.
- **Apple's hidden address is a separate account.** It matches no existing account and no invite. The person
  is told once on profile setup and can sign in with their email instead.
- **Invites are unchanged.** `app.invite_address_state` compares the caller's confirmed email, whatever the
  sign-in method.
- **What each provider receives.** Apple and Google learn that this person uses the app and when they sign
  in. We send them nothing about children, organizations or teams, and ask Google for identity only (no other
  access to the person's Google data). We receive a stable subject id, the email (or Apple's relay address) and
  whether it is verified, and from Apple, on first authorisation only, the name: held in memory to prefill
  profile setup, forgotten on save or sign-out, stored only when the person saves their profile.
- **The Google library sends nothing to its author.** Read at 2.3.1: no network calls, telemetry or install
  scripts of its own. On Android it keeps a record per Google sign-in (email, name, Google id; encrypted, in the
  app's private storage) until the app's data is cleared; its sign-out, which the app calls, removes only the
  token.
- **Secrets.** The app holds only public client IDs, set at build time. The Google client secret lives in
  Supabase's settings.
- **Apple first-class.** Google is never offered on iPhone without Apple beside it (App Review 4.8).

## Measured

- Local trial, 2026-12-25 (gotrue v2.199.0, stand-in issuers): linking by verified email in every order; the
  unverified refusal and its side effects; the nonce rules; audience and signature checks.
- Simulator, 2026-12-27 (iPhone 17 Pro, real Google account, local sign-in service with the nonce check on): a
  Google sign-in through the library was accepted and reached profile setup.
- Not measured: Apple's sheet and any Android run on a real phone; hosted Supabase.

## Alternatives considered

- **Browser-based OAuth through Supabase:** a redirect hop and tokens in URLs, which ADR 0004 rejected for
  links; a worse experience than the native sheets.
- **`@react-native-google-signin/google-signin`, free version:** no nonce support and built on Google's
  deprecated Android sign-in; it would need Supabase's nonce check switched off for Google.
- **Its licensed version ("Universal Sign In"):** does everything needed, for a yearly fee; kept as the
  fallback, a one-file change (`apps/mobile/src/auth/google.ts`).
- **Our own account merging for relay addresses:** guessing identity from name or phone would let one person
  into another's family data.
- **Apple on Android:** needs the web flow; deferred.

## Consequences

- Three native dependencies (`expo-apple-authentication`, `react-native-nitro-google-signin`,
  `react-native-nitro-modules`) and an entitlement: every release needs builds that include them. The Google
  library has one maintainer and was first published in June 2026.
- The provider sheets cannot be automated: a manual check on real phones before each release that touches
  sign-in (release blocker 62).
- Hosted Supabase must have the providers on with the nonce check on, and the hosted settings check must be
  updated first (release blocker 61).
- Account deletion must also revoke the Apple sign-in (release blocker 63). Email to relay addresses needs our
  sending domain registered with Apple (release blocker 64).
- The record the Google library leaves on an Android phone is to be decided before Google ships on Android
  (release blocker 65).
