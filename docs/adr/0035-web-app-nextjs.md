# 0035. Web app: Next.js beside the phone app

- Status: Accepted (2026-12-29)
- Date: 2026-12-29
- Supersedes: the web part of [0005](0005-client-platform-expo-router-and-theme-tokens.md) (Expo Router web; a separate web app rejected). The rest of 0005 stands.

## Context

- ADR 0005 chose one Expo client and said a later browser portal would be Expo Router web. It rejected a separate Next.js admin app, and said a Next.js app for searchable public league pages would need its own ADR.
- Rule XIII (mobile-first) requires everyday user-facing capabilities to ship usable on a phone. Admin-heavy work may be web-first; the phone keeps a light version of that work.
- `CLAUDE.md` and `README.md` no longer describe the phone as the only client.
- Public pages (marketing, and club and league pages) must be indexable.
- The web app is for everyone with access to a league or club: admins first, then families, coaches and treasurers.
- ADR 0001: every client talks only to the Hono API. The API verifies the Supabase access token and runs each request as that user, so row-level security applies. Clients do not call Postgres or PostgREST.
- ADR 0004 and ADR 0034: sign-in uses the same Supabase accounts. The API's auth model does not change for a second client.
- ADR 0024: families pay through a PaymentIntent on the club's connected account. Stripe's components take the card details. A web portal was already named as a later reuse of that PaymentIntent flow.
- `docs/design.md` is the target look for every client, phone and web. Colours and sizes live in `packages/theme`.
- The API already runs as a Node web service on Render (`docs/staging.md`).

## Decision

- **Same repo, new `apps/web`.** Not a new repo, and not Expo Router web.
- **Next.js, React and TypeScript.** Public pages render on the server. Signed-in pages run in the browser.
- **Data on the client:** TanStack Query (already used by the phone app) and TanStack Table.
- **Look:** Tailwind and shadcn/ui, using the tokens in `packages/theme`. New screens follow `docs/design.md`.
- **Sign-in:** the same Supabase accounts as the phone app. The session is kept in the browser. The web app sends the access token to the Hono API as a bearer token. The API's auth model does not change.
- **Payments:** Stripe's web payment form on the existing PaymentIntent flow (ADR 0024). Card details stay in Stripe's form. Principle VIII is unchanged.
- **Tests:** Vitest for logic, Playwright for browser flows.
- **Hosting:** a Node web service on Render, beside the API.
- **Shared packages:** `packages/contracts`, `packages/domain`, `packages/theme`, and a new `packages/api-client` extracted from `apps/mobile/src/api`.
- **Hard rule, same as the phone app:** the web app talks only to the Hono API, never to Postgres or PostgREST. A build check fails if `apps/web` imports a database client.
- **Who it is for, and in what order.** Heavy work is web-first: creating leagues, registration setup, league scheduling, finance reports, bulk changes. The phone keeps a light version of admin work. Build order:
  1. Foundation: sign-in, navigation, league/club switcher, automatic sign-out, one real page (the registrations table).
  2. Admin setup: leagues, clubs, seasons, divisions, teams, registration settings.
  3. Public and family: marketing home, public club and league pages, sign up and pay from a link without the app. The pay step depends on the payments decisions still open with the owner.
  4. Finance reports and league scheduling (needs new API work).
  5. Coaches and the rest: rosters, schedules, chat.

## Alternatives considered

- **Expo Router web, reusing the phone screens** (ADR 0005): one client codebase. Rejected by the owner for this portal: public pages need server rendering for indexing, and admin tables need a browser layout. ADR 0005 already noted that Expo Router web's fitness for data-heavy admin tables was unverified.
- **A separate repository:** splits contracts, domain and theme, and doubles the review path. Rejected: same repo, new `apps/web`.
- **The web app calling Postgres or PostgREST:** fewer API endpoints, and a second data path to secure. Rejected: ADR 0001's single path through the Hono API stands, with a build check on `apps/web`.
- **A client-only single-page app for every route:** simpler hosting, weaker indexing of public pages. Rejected: public pages render on the server; signed-in pages run in the browser.

## Consequences

- Two clients share contracts, domain rules, theme tokens and, after the extract, the API client. A contracts change has to keep both clients working.
- Rule XIII, `CLAUDE.md` and `README.md` carry the matching wording.
- Sign-in, children's data, money and access-rule work on the web stays on the full lane (`/leanflow:feature`).
- Each later web brief maps its new files in `e2e/selection/areas.ts` (ADR 0012). Until `apps/web` exists, this ADR adds no source files.

### Follow-ups (out of scope for this ADR)

These are known gaps the web work will meet. Each needs its own decision or brief. This ADR does not change them.

- **Older phone-only records:** ADR 0001, ADR 0004 and ADR 0034, ADR 0024, ADR 0028, ADR 0026, ADR 0033, ADR 0006, and the secrets rule in `docs/rules.md` still assume a phone-only client in places. Each is updated later, with the first brief that touches it.
- **ADR 0028 public listings:** public club and league listings are readable only by signed-in adults. Indexable public pages need an ADR change, new no-sign-in endpoints limited to the same public fields, a security review, and new wording on the admin's Public setting.
- **CORS:** the API has no CORS setup for a browser origin.
- **Browser links:** `apps/api/src/routes/links.ts` returns 404 to browsers for the current link paths, and Stripe return pages redirect only to the app scheme.
- **Treasurer and league finance access:** treasurers cannot see payments today (`docs/registration-plan.md`), and a league role gives nothing inside a club (ADR 0033). League-level finance views are a separate access decision.
- **Admin second step:** admin sign-in has no second step (ADR 0026). Browser use, including on shared computers, is a reason to revisit that decision.
- **`e2e/selection/areas.ts`:** every new source file must be mapped there, or `scripts/verify --quick` fails.
