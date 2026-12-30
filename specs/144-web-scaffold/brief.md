# 144 — Web client foundation (card #44)

**Lane:** full — sign-in (`docs/rules.md`: who can read whose data, sign-in)

**Card:** #44  
**Direction:** ADR 0035 (proposed, PR #61 / `web-adr`, file `docs/adr/0035-web-app-nextjs.md`): same repo, `apps/web`, Next.js + React + TypeScript; public pages server-rendered; signed-in pages in the browser; TanStack Query and TanStack Table; Tailwind and shadcn/ui on `packages/theme`; Vitest and Playwright; Render Node web service beside the API; `packages/api-client` from the mobile API client pattern; build guardrails if `apps/web` imports a database client; every new source file mapped in `e2e/selection/areas.ts`.

**Stacked pull requests:** **#62 `144-web-shared`** (this brief’s first commit) lands shared packages, theme tokens, and guardrails. **#63 `144-web-app`** stacks on it and lands `apps/web`.

The private board could not be reached when work started, so `scripts/board start` was skipped (`docs/board.md` step 6).

## What and why

Leagues and clubs need a browser client for admin-heavy work (registration setup, tables, reports) while the phone keeps everyday and light admin use (rule XIII change proposed in ADR 0035). Card #44 starts that program: shared API client and theme assets first, then the Next.js shell in the stacked PR.

## Done when — shared (`144-web-shared`, PR #62)

- S1. `@sm/api-client` type-checks and unit tests pass; requests use `Authorization: Bearer` and `cache: "no-store"`.
- S2. Tokens 1.5 ship beside today’s mobile `light` / `onboardingTheme`; existing `@sm/theme` tests still pass.
- S3. `scripts/checks/web-guardrails.sh` (and its self-test) run under `scripts/verify --quick`; when `apps/web` is absent the check skips cleanly.
- S4. `packages/api-client/**` and `apps/web/**` are mapped in `e2e/selection/areas.ts`.

## Done when — app (`144-web-app`, PR #63)

- A1. `apps/web` (`@sm/web`) builds, type-checks and lints in the monorepo.
- A2. Email OTP sign-in (same Supabase accounts as mobile). Signed-in users see a shell (nav frame, theme toggle, sign-out); API 403 shows a permission-denied view.
- A3. Public pages render on the server; signed-in pages run in the browser. The Supabase session is kept in the browser; only the access token goes to the Hono API as a bearer token. No server-side cookie session for API auth (`@supabase/ssr` is forbidden).
- A4. Client data fetching uses TanStack Query; tables will use TanStack Table. Styling uses Tailwind and token CSS from `packages/theme`, growing toward shadcn/ui primitives aligned with `docs/design.md`.
- A5. Vitest covers web logic; Playwright covers at least one browser flow. With `apps/web` present, `web-guardrails` must pass.
- A6. Web holds only public env (`EXPO_PUBLIC_*` pattern: Supabase URL, publishable key, API base URL). No database URL, service-role key or Stripe secret in web env or bundles.
- A7. **Security pass (PR #63, retargeted to `main`):** Light/Dark redirect stays on this site; Referer paths `//`, `/\`, and encoded `/%2F/` and `/%5C/` variants return `/`. Response security headers are present on every reply. Production returns 404 for `/dev/kit` and `/dev/session`. The dev session is env-gated. `web-guardrails` covers all of `apps/web`. Full `scripts/verify` is still pending a machine with Docker.

## Out of scope

- Feature screens beyond the shell (registrations table and the ADR 0035 build-order items are later briefs).
- Moving the mobile app onto `@sm/api-client` (mobile keeps `apps/mobile/src/api/client.ts` for now).
- API CORS, production Render deploy, and SEO public listings (ADR 0035 follow-ups).
- TanStack Table wiring and full shadcn/ui kit until a feature brief needs them.

## What changes

**PR #62 (this branch)**

- **New package:** `packages/api-client` (`@sm/api-client`), extracted from `apps/mobile/src/api/client.ts` with injectable token refresh.
- **Theme (additive):** `packages/theme/tokens-1.5/` (`tokens.json`, `tokens.css`, `theme.ts`), `src/tokens15.ts`, logo SVGs, README; mobile exports unchanged.
- **Checks:** `scripts/checks/web-guardrails.sh`, `scripts/checks/test-web-guardrails.sh`; wired in `scripts/verify` and PR checks.
- **Selection:** `e2e/selection/areas.ts` rules for `packages/api-client/**` and `apps/web/**`.

**PR #63 (`144-web-app`)**

- **New app:** `apps/web` (`@sm/web`), Next.js App Router, Tailwind 4, `@tanstack/react-query`, Playwright.
- **New web UI (named):** sign-in page, signed-in shell, permission-denied view, theme toggle, `/dev/kit` and shell primitives; no live feature pages yet.

## Plan

The web app is a client of `apps/api` only (ADR 0001). Sign-in uses `supabase-js` in the browser with the same OTP flow as mobile (ADR 0004); the API auth model does not change. Route handlers, if any, are limited to auth callback plumbing and must not hold an API session in cookies.

### Principles this change touches

- **I Tenant isolation:** web never talks to Postgres or PostgREST; guardrails fail on database clients and `supabase.from` / `.rpc` in `apps/web`.
- **II Data minimization:** the shell shows no children’s fields.
- **V / sign-in:** same accounts; bearer token to the API after browser session establishment.
- **IX:** no analytics or extra third-party SDKs in the scaffold. The web build fetches Anton and Inter from Google Fonts through `next/font/google`; that call sends no user data.
- **XI:** shell controls are keyboard-reachable and use token contrast (light/dark).
- **XIII:** shell works at phone width; admin-heavy UI grows on web per ADR 0035.
- **Secrets:** public keys only in the web bundle.

### Guardrails (`web-guardrails.sh`)

1. Web talks only to the Hono API through `@sm/api-client` (no raw `/v1/` fetch in `apps/web/src`).
2. No Server Actions, no database client imports, no PostgREST calls in `apps/web`.
3. No `@supabase/ssr` and no server-side cookie session for API access.
4. `packages/api-client` sends `Authorization` and `cache: "no-store"`.
5. Each new file under `apps/web` or shared web packages stays mapped in `e2e/selection/areas.ts`.

### Tests (full lane)

- **Shared:** `packages/api-client` unit tests; `test-web-guardrails.sh`; `@sm/theme` tests unchanged.
- **App (PR #63):** web Vitest (theme choice, 403 mapping, production refuses dev-only session); Playwright sign-in path; `pnpm --filter @sm/web build`.
- Tests-first by a separate agent, security review, and full `scripts/verify` remain required before merge per full lane.

---

## Work log

- [x] Brief (aligned with ADR 0035; browser session + bearer)
- [x] `packages/api-client`
- [x] Tokens 1.5 beside mobile theme
- [x] `web-guardrails` + verify / CI wiring
- [x] `e2e/selection/areas.ts` for api-client and apps/web
- [x] `apps/web` scaffold, sign-in, shell, Playwright — **PR #63 `144-web-app`** (security pass in A7)

### Changed after approval

- Stacked delivery: shared packages land before `apps/web`.
- Session model: browser-held Supabase session and bearer to the API; `@supabase/ssr` rejected (guardrail), not cookie-based API auth.

### Deferred

- Full `scripts/verify`, separate tests-first agent, security review: required before merge (full lane).
- CORS, public listings (ADR 0028), Stripe web pay, feature pages: ADR 0035 follow-ups and later briefs.
- Render deploy: after the app PR; staging config is a later owner step.

## Follow-up cards

- The club join page `/join/[slug]`.
- Moving mobile onto `packages/api-client` once `ApiError` carries the count fields and there is a typed endpoint table.
- TanStack Table and shadcn when a screen needs them.