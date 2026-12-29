# PENDING JUDER Q3 FRAMEWORK CONFIRMATION — do not merge

**Lane:** full — sign-in (docs/rules.md: who can read whose data, sign-in)

Card #44. Jason Anderson approved starting this on a branch on Dec 29, 2026, 8:24 AM CT, ahead of Juder's Q3 (Next.js vs Expo Web). If Juder picks another framework, this branch is thrown away.

The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6).

## What and why

Club admins and parents will open Sideline360 in a web browser. This change adds a Next.js App Router scaffold in `apps/web`, a shared `packages/api-client` used by web, and tokens 1.5.0 for that web shell. The phone app stays the product; this is the extra browser surface (principle XIII). No feature screens.

## Done when

- A1. `apps/web` builds, type-checks and lints in the existing pnpm/Turbo monorepo.
- A2. A visitor can open a sign-in page and, when signed in, see a shell: logo, nav frame, Light/Dark toggle, sign-out, empty main area. A 403 from the API shows a permission-denied view.
- A3. Web talks only to the Hono API through `packages/api-client`. Mobile keeps `apps/mobile/src/api/client.ts`.
- A4. Tokens 1.5.0 sit beside the current light theme. `apps/mobile` still reads `light` / `onboardingTheme`. The user's Light/Dark choice wins; club colours are accents only. Logos are the SVG files, uncropped.
- A5. The guardrails below are true and covered by the test list.

## Out of scope

- Feature screens, role switcher, join links, live club branding fetch, Owner Portal.
- Moving the mobile client into `packages/api-client`.
- CORS on the API (BE-3), hosting choice, staging deploy.
- Playwright phone-style smoke against a live Supabase project.

## What changes

- **New app:** `apps/web` (`@sm/web`).
- **New package:** `packages/api-client` (`@sm/api-client`).
- **Theme (additive):** `tokens.json`, `tokens.css`, `theme.ts`, `tokens15.ts`, `README.md`, SVG logos `sideline360-lockup-on-light.svg`, `sideline360-lockup-on-dark.svg`, `sideline360-mark-on-light.svg`, `sideline360-mark-on-dark.svg`, `sideline360-wordmark-on-light.svg`, `sideline360-wordmark-on-dark.svg`. Existing `light`, `onboardingTheme`, `withAccent` stay.
- **New web pieces named here:** sign-in page, signed-in shell, permission-denied view, Light/Dark toggle, icons, page headers, drawer, modal, stepper, toast, loading/empty/error states, `/dev/kit`. No new mobile UI components.
- **Not connected yet:** live branding, role-scoped nav, real feature pages. Nav items are labels in a frame only.

## Open questions

- Juder Q3: confirm Next.js App Router. Until then this branch must not merge.

## Plan

Next.js is a client of `apps/api`. Session cookies use `@supabase/ssr`. The access token is sent as `Authorization: Bearer`. Route Handlers are limited to the auth callback and sign-out. No Server Actions. No database URL, service-role key or Stripe secret in web env or bundles.

`packages/theme` keeps today's light-only exports for mobile. Tokens 1.5.0 live in new files so branch `134-shared-colours` can still land. Web loads `tokens.css` and applies `data-theme` from the user's Light/Dark choice (`resolvePreferredMode`: user choice first). Club colours, when present later, only set `--org-*` accents.

A local, clearly labelled dev-only session may open the shell when Supabase is not available. It is compiled out of production (`NODE_ENV === "production"`).

### Principles this change touches

- **I Tenant isolation:** web never queries Postgres. The API still runs as `authenticated` with RLS.
- **II Data minimization:** the shell shows no children's fields. Authenticated fetches use `cache: 'no-store'`. Signed-in routes are `force-dynamic`. Responses send `Cache-Control: private, no-store`.
- **V Guardians / sign-in:** email OTP through Supabase Auth, same as mobile. Session in cookies, not localStorage.
- **IX No child data to third parties:** no analytics SDK.
- **XI Accessibility:** shell controls are keyboard-reachable, labelled, and use token contrast, including Dark.
- **XIII Mobile-first:** the shell works at 390 px wide. Phone remains the primary client.
- **Secrets:** web holds only the public Supabase URL and publishable key, plus the API base URL.

### Guardrails

1. Web talks only to the Hono API through `packages/api-client`.
2. No Server Actions or Route Handlers touch the database.
3. No Supabase service-role key in `apps/web`, its env files or client bundles.
4. Sign-in uses Supabase Auth with `@supabase/ssr` cookies; the access token goes to the API as `Authorization: Bearer`.
5. Signed-in pages are never statically rendered (`force-dynamic`); authenticated fetches use `cache: 'no-store'`.
6. No children's data in any Next.js cache.

### Tests (full lane)

- `packages/api-client`: Bearer header, `cache: 'no-store'`, 403 becomes a forbidden error.
- `apps/web` unit: Light/Dark user choice wins; 403 maps to the permission-denied view; production refuses the dev-only session.
- `scripts/checks/web-guardrails.sh`: no database imports, no direct API `fetch` in web, no service-role / `DATABASE_URL` / Stripe secret names, signed-in layout exports `dynamic = 'force-dynamic'`, api-client sets `no-store`.
- Existing `@sm/theme` tests still pass (`light` unchanged).
- `scripts/verify --quick` and `pnpm --filter @sm/web build`.

Tests-first by a separate agent, a security review, and a full `scripts/verify` are still required before merge. This run writes the tests with the scaffold because the branch is a throwaway pending Q3.

---

## Work log

- [x] Brief
- [x] `packages/api-client`
- [x] Tokens 1.5.0 added beside the current theme
- [x] `apps/web` scaffold, sign-in, shell, permission-denied
- [x] Guardrail checks, verify wiring, CI
- [x] `scripts/verify --quick` and web production build
- [x] Screenshots of sign-in and the shell
- [x] WEB-1 primitives, S1 frame, kit page

### Changed after approval

- Webpack needs `extensionAlias` so `@sm/contracts` `.js` imports resolve to `.ts`.
- One generated line in `tokens-1.5/theme.ts` was narrowed so `noUncheckedIndexedAccess` type-checks.

### Deferred

- Full `scripts/verify`, separate tests-first agent, and security review: still required before any merge, and blocked on Q3.
- CORS, live branding, role navigation: later tickets.
