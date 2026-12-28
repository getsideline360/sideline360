# 059 — Sign in with Apple and Google

**Lane:** full — sign-in, two new outside services, new dependencies (rules I, IX; ADR 0004)

**Status: plan ready for the owner (2026-12-25). Nothing is built.** The owner answered the nine
open points "as recommended" and has turned on Sign in with Apple for the app identifier. The trial
is done (results below). Two things are open before the build: the Google library choice (point 8,
the trial changed the recommendation) and the three Google client IDs, which did not arrive in the
message (they showed as `<...>`). Main is merged in.

## What and why

The sign-in screen shows "Continue with Apple" and "Sign in with Google". Both answer "Coming soon.
Sign in with your email for now." Parents expect them to work, and they remove the wait for an email
code. This would make both real, beside the email code, which stays.

## Done when

- A1. On an iPhone, "Continue with Apple" shows Apple's own sheet and signs the person in. A new
  person goes to profile setup; a returning one goes where sign-in sends them today.
- A2. "Sign in with Google" does the same with Google's sheet, on iPhone and Android.
- A3. Someone who already signs in with an email code, and uses Apple or Google with **the same
  address**, lands in the same account: same children, same roles. No second account.
- A4. Someone who hides their address with Apple gets a new account under Apple's relay address and
  is told so once, with a way back ("Already have an account? Sign in with your email").
- A5. An invite sent to an address can only be accepted by a sign-in whose address matches, however
  the person signed in (ADR 0025, unchanged).
- A6. Cancelling either sheet returns to the sign-in screen with no error.
- A7. Sign out, sign out everywhere, the 30-day limit, Face ID unlock and the 18+ step work the same
  for every way of signing in.
- A8. A build that cannot offer a provider (the free "personal" build; Android for Apple) does not
  show that button.

## Out of scope

- Passwords, phone-number sign-in, Facebook or any other provider.
- Linking or unlinking providers from Account. Changing an account's email.
- Apple sign-in on Android (it needs a web redirect flow; a different feature).

## Open points, with Claude's recommendation

1. **Same email, existing account (linking).** Recommend: rely on Supabase's rule that a sign-in
   from a provider with a **verified** email joins the existing user with that email. *Unmeasured:*
   this must be proven on the local stack before the plan is final (a spike: make an email-code
   user, sign in with a test identity token for the same address, expect one `auth.users` row and
   the same `sub`). If it does not hold, stop and re-plan; never merge accounts in our own code.
2. **Apple "Hide My Email".** The relay address is a different address, so it is a different
   account, and no invite will match it. Recommend: allow it, treat it as a new account, and show
   one plain line on profile setup when the address ends in `privaterelay.appleid.com` (A4). Do not
   try to match people by name or phone. Email we send to a relay address needs our sending domain
   registered with Apple (owner checklist).
3. **A second sign-in step for admins.** The work-state note says "admin MFA still required". It was
   removed on 2026-12-20 (ADR 0026), so there is nothing to keep. Recommend: no extra step.
4. **Both together or Apple first.** Apple's review rule 4.8 requires an equivalent private option
   wherever a third-party sign-in such as Google is offered; Sign in with Apple is the usual way to
   meet it. Recommend: ship both in one release; if only one is ready, ship Apple alone, never
   Google alone on iPhone.
5. **Names.** Apple gives the name only the first time a person authorises the app. Recommend:
   prefill profile setup from it when present (as 055 does from create account), never store it
   before the person saves their profile.
6. **Create account screen.** Recommend: leave it email only for now; the buttons live on sign-in.
   A person who taps Apple or Google has not ticked the terms box, so they have no acceptance row
   (058) and are covered by 058's later "ask everyone without the current version".
7. **Deleting an account.** Apple requires that deleting an account also revokes the Apple sign-in.
   Recommend: add it to release blocker 4 (in-app deletion); not part of this build.
8. **Libraries.** Recommend `expo-apple-authentication` (Expo's own) and
   `@react-native-google-signin/google-signin`. Both are native code, so both need a new build.
   *Unmeasured:* that the Google library's free version supports the id-token-with-nonce flow that
   Supabase needs on Expo SDK 58 / React Native 0.88; check in the spike before the plan is final.
9. **Testing.** Apple's and Google's sheets cannot be driven by the phone flows. Recommend: logic
   tested with fakes in jest and with test identity tokens against the local stack; one manual pass
   on a real iPhone and a real Android phone recorded in the brief; a release-blockers row for it.

## What only the owner can do (before the build starts)

Plain words; none of this can be done by Claude or the co-developer's agents.

1. **Apple team.** On the Apple Developer account that signs the TestFlight build (the co-member's
   team): turn on "Sign in with Apple" for the app's identifier (and the beta identifier if it
   differs). Tell me the team ID is unchanged.
2. **Apple email relay.** In the same account, under "Sign in with Apple for Email Communication",
   register the domain our sign-in and notice emails are sent from, so mail to hidden addresses
   arrives.
3. **Google.** In Google Cloud Console, create a project (or pick ours), set up the OAuth consent
   screen (app name, support email, privacy policy link — the real privacy text is release blocker
   work from 058), and create three OAuth clients: **Web**, **iOS** (our bundle identifier) and
   **Android** (our package name and the signing key's SHA-1). Give me the three client IDs. They
   are not secrets.
4. **Hosted Supabase (staging, later production).** In Authentication → Providers: enable Apple and
   enter our bundle identifier(s) as the client IDs; enable Google and enter the Web client ID and
   its secret, with the iOS and Android client IDs as additional allowed IDs. Check that linking
   accounts by verified email is left on. The Google secret stays in the dashboard; it never goes in
   the repo or the app.
5. **New build.** After the code merges: a new TestFlight build (native modules and the Apple
   entitlement change), and a new Android build.
6. **Decide** points 1–9 above, or say "as recommended".

## What changes (when built)

- **Data:** none of ours. Supabase adds an identity row per provider to its own `auth.identities`.
- **API:** none expected: the API already trusts any Supabase session (ADR 0004). *To confirm in the
  plan:* every place that reads the caller's email (`app.invite_address_state`, ADR 0025) behaves
  the same for a provider sign-in, including `email_confirmed_at`.
- **Screens:** `(auth)/sign-in.tsx` (the two buttons do something; hidden where unavailable);
  `(onboarding)/profile.tsx` (relay-address line; name prefill).
- **App:** `apps/mobile/src/auth/sign-in.ts` gains `signInWithApple()` and `signInWithGoogle()`,
  each ending in Supabase `signInWithIdToken({ provider, token, nonce })`; `app.config.ts` gains the
  Apple entitlement and the Google plugin, by build variant.
- **Local stack:** `supabase/config.jsonc` `auth.external.apple` / `google` for tests only.
- **Docs:** new ADR (draft below); ADR 0004 amended to point at it; release-blockers rows.

## Trial results (2026-12-25, local stack)

How: a throwaway copy of the local sign-in service (gotrue v2.199.0, our settings and database, Apple
and Google switched on) with stand-in Apple and Google issuers, so Supabase's real Apple and Google
code ran. No real Apple or Google account, nothing hosted. Test users removed afterwards.

- **Same verified address joins the existing account: yes.** Email code first, then Google, then
  Apple: one user, same id, in every order tried. Capital letters in the address make no difference.
- **Address not verified by the provider: refused** (`provider_email_needs_verification`), never
  joined. Side effects seen: Supabase leaves an empty user row with no address each time, and may
  send a confirmation email to that address. If the provider later verifies, that person lands in
  the empty row, not in their email account. So the app must refuse such a token itself, first.
- **Apple hidden address:** a new, confirmed account, as planned.
- **Provider users have a confirmed address**, so the invite rule (`app.invite_address_state`) reads
  them like anyone else. The session is an ordinary one; the API reads nothing about the method.
- **Nonce:** Supabase wants the SHA-256 of our nonce inside the token and the plain nonce beside it;
  wrong, missing on one side, or unhashed are all refused. Wrong audience and altered tokens refused.
- **Google library, free version (17.0.0, package read): no nonce support.** Its docs say the nonce
  is licensed-only, and that the free version sits on Google's deprecated Android sign-in SDK. With
  Supabase's "skip nonce check" on for Google, tokens with or without a nonce are accepted and the
  audience check still holds (measured).
- **Unmeasured:** anything on a real phone (the sheets; whether the free library's iPhone tokens
  carry a nonce we cannot know, as reports say); hosted Supabase's settings.

**Point 8, new recommendation (owner decides):** buy the licensed version, "Universal Sign In"
($249 a year for a team of up to 15, $79 for one developer; its site says Expo EAS customers may get
it free). It keeps the nonce check on and uses Google's current Android sign-in. The alternative is
the free version with the nonce check switched off for Google only: no cost, weaker protection
against a stolen token being replayed, and an Android SDK Google may remove. The plan below fits
either; only `google.ts` and one Supabase setting differ.

## Plan

**Approach.** Each button gets an identity token from the phone's own sheet and trades it with
Supabase for an ordinary session; everything after that is today's code. Not built: account linking
screens, our own account merging, Apple on Android, the create-account screen, any API or database
change.

**Interfaces (mobile only).**

- `apps/mobile/src/auth/providers.ts`
  - `type Provider = "apple" | "google"`
  - `type ProviderResult = { ok: true; name?: { first?: string; last?: string } } | { ok: false; reason: "cancelled" | "unverified_email" | AuthFailure }`
  - `providersAvailable(): Provider[]` — Apple: iPhone, not the `personal` variant, and
    `isAvailableAsync()`; Google: a client ID is configured for this build. Empty list, no buttons.
  - `signInWithProvider(p: Provider): Promise<ProviderResult>` — makes a 32-byte nonce, gives the
    sheet its SHA-256, reads the returned token's `email_verified` and stops with
    `unverified_email` if it is not true, then `signInWithIdToken({ provider, token, nonce })`.
- `apps/mobile/src/auth/apple.ts`, `google.ts` — the only files that import the native libraries:
  `getToken(hashedNonce): Promise<{ token: string; name? } | "cancelled">`.
- `classifyAuthError` gains `provider_email_needs_verification` → `unverified_email`.
- `apps/mobile/src/onboarding/prefill.ts` (in memory, as 055): Apple's name for profile setup; and
  `isRelayAddress(email)` for the one-line notice on profile setup.
- `app.config.ts`: `usesAppleSignIn` except on `personal`; the Google plugin and `extra.google =
  { webClientId, iosClientId }` (public IDs, by variant; absent on `e2e` and `personal`).
- `supabase/config.jsonc`: `auth.external.google` and `apple` enabled for local use, client IDs
  only, secret from the environment.
- `e2e/provider-trial/`: the trial kept as a script run on demand (and whenever the Supabase version
  changes), not part of `scripts/verify`.

**Rules.** I: no policy or function changes; pgTAP proves `invite_address_state` for a
provider-made user (match, mismatch, relay address). II: no new stored fields; the name is held in
memory until the person saves. IX: ADR 0034 lists what Apple and Google receive (nothing about
children); the licensed library, if chosen, is a build-time dependency and receives no user data.
Secrets: only public client IDs in the repo.

**Tests first** (a separate agent): unverified token never reaches Supabase; nonce is hashed for
the sheet and plain for Supabase; cancel returns to sign-in with no message (A6); buttons by variant
and platform (A8); new person → profile setup, returning → `/` (A1, A2); relay notice (A4); the
pgTAP invite cases (A5). A3 and A7 rest on the trial script and the manual phone pass.

**Credentials only the owner has:** the three Google client IDs; the Web client secret in local
settings (only for the manual phone pass); the library licence key if chosen; a real iPhone and
Android phone for the manual pass.

**Release blockers to add:** hosted Supabase provider settings (and the nonce setting); manual phone
pass before each sign-in release; Apple revocation on account deletion (blocker 4); relay-mail
domain with Apple.

## Draft ADR (would be `docs/adr/0034-sign-in-with-apple-and-google.md`)

> # 0034. Sign in with Apple and Google
>
> - Status: Proposed (drafted 2026-12-25 in specs/059-apple-google-sign-in; not accepted)
> - Feature: specs/059-apple-google-sign-in
>
> ## Context
>
> - Sign-in is by email code or link only (ADR 0004). The restyled sign-in screen shows Apple and
>   Google buttons that do nothing.
> - Every invite is bound to a sign-in email (ADR 0025). The second sign-in step for admins was
>   removed (ADR 0026).
> - Principle IX: each outside service that receives personal data is listed in an ADR with exactly
>   what it receives and why.
>
> ## Decision
>
> - **Native sheets, Supabase session.** The app asks Apple (`expo-apple-authentication`, iPhone
>   only) or Google (`react-native-nitro-google-signin`, iPhone and Android) for an
>   identity token with a one-time nonce, and exchanges it with Supabase `signInWithIdToken`. No
>   browser redirect, no provider token stored by us. The session that results is an ordinary
>   Supabase session: storage, the per-statement session check, sign-out, the 30-day limit and Face
>   ID unlock are those of ADR 0004.
> - **Email code stays** and remains the only way on builds that cannot offer a provider.
> - **One person, one account, by verified email.** A provider sign-in whose verified email equals
>   an existing user's email is that user (Supabase's identity linking). We never merge accounts in
>   our own code and never match on name or phone.
> - **Apple's hidden address is a separate account.** It matches no existing account and no invite.
>   The person is told once, and can sign in with their email instead.
> - **Invites are unchanged.** `app.invite_address_state` compares the caller's confirmed email,
>   whatever the sign-in method.
> - **What each provider receives.** Apple and Google learn that this person uses the app and when
>   they sign in. We send them nothing about children, organizations or teams. We receive: a stable
>   subject id, the email (or Apple's relay address) and whether it is verified, and from Apple, on
>   first authorisation only, the name, which is used to prefill profile setup and stored only when
>   the person saves their profile.
> - **Secrets.** The app holds only public client IDs. The Google client secret lives in Supabase's
>   settings.
> - **Apple first-class.** Google is never offered on iPhone without Apple beside it (App Review
>   4.8).
>
> ## Alternatives considered
>
> - **Browser-based OAuth through Supabase:** a redirect hop and tokens in URLs, which ADR 0004
>   already rejected for links; a worse experience than the native sheets.
> - **Our own account merging for relay addresses:** guessing identity from name or phone would let
>   one person into another's family data.
> - **Apple on Android:** needs the web flow; deferred.
>
> ## Consequences
>
> - Two native dependencies and an entitlement: every release needs builds that include them.
> - The provider sheets cannot be automated: a manual check on real phones before each release that
>   touches sign-in.
> - Account deletion (release blocker 4) must also revoke the Apple sign-in.
> - Email to relay addresses needs our sending domain registered with Apple.
> - Unverified at drafting: Supabase's linking behaviour for id-token sign-ins and the Google
>   library's nonce support on this SDK; both are the spike's job, and this ADR is not accepted
>   until they are measured.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written (2026-12-25). No build, no pull request, by the owner's instruction.
- [x] Owner: decisions 1–9 "as recommended"; Apple capability on (2026-12-25)
- [x] Main merged in; trial run on the local stack (points 1 and 8); plan written
- [x] Owner approved the plan (2026-12-25). Still open: Google library (point 8), the three client IDs
- [x] Tests first (separate agent): four app test files, pgTAP 136
- [x] Build of the Apple half and shared logic; Google off (`GOOGLE_BUILT = false`, button hidden)
- [x] Code review (10 findings, 9 fixed, 1 to blocker 61) and security review (no hole; name on
      sign-out fixed; ADR and hosted check outstanding). Provider tests: 8 files, 60 tests pass.
- [ ] Quick check green: **never passed**, machine under load (blocker 66). Rerun when quiet.
- [x] Google half built with the Nitro library, off until client IDs are set; second security
      review: no hole (ADR and Android record outstanding). Never run on a phone.
- [ ] Full check once; manual phone pass; ADR 0034 into `docs/adr/`; wrap-up

### Changed after approval

- **Google library (owner, 2026-12-27): `react-native-nitro-google-signin`** (MIT, free), not the
  licensed "Universal Sign In". Read at 2.3.1: nonce on both phones, Google's current Android
  sign-in. Adds `react-native-nitro-modules`. One maintainer, first published June 2026; its
  compatibility list stops one React Native version short of ours. Only `google.ts` uses it.
- Client IDs are build-time variables `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`; unset (today)
  means no Google button. On iPhone Google is offered only beside Apple.
- The Google pod is linked into every iPhone build, and `pod install` failed without three extra
  Podfile lines (measured); `app.config.ts` now always adds them (`pod install` then completes).
- **Android keeps a record per Google sign-in** (email, name, Google id; encrypted, app-private)
  until the app's data is cleared; the library's sign-out removes only the token. Goes in ADR 0034.
- The package's own notes tell coding agents to run a global `npx skills add`; never run it.

- `providersAvailable()` is synchronous: platform, variant and whether the Apple native module is in
  the build; no `isAvailableAsync()` call.
- `supabase/config.jsonc` keeps Apple and Google **off**: no test goes through it and the enabled
  form needed a secret no machine sets. The trial script runs its own throwaway service.
- `e2e/provider-trial/` is not added yet; the trial scripts exist only in a session scratch folder.
- New on-screen wording, not yet approved by the owner: two failure notices and the "Sign in with
  your email" button beside the hidden-address notice.

### Deferred
