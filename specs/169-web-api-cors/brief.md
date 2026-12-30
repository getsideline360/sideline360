# 169 — Web app can call the API from a browser on staging

**Lane:** quick

Card: #44

Follow-up to ADR 0035 (web app in `apps/web`). Spec 144 left API CORS and the staging web service out of scope. ADR 0035 is Accepted on `web-adr` (PR #61); `docs/adr/0035-web-app-nextjs.md` is not on this commit of `main`. `apps/web` is on `main` after PR #63.

The board could not be reached from this session, so `scripts/board start 44` was skipped (`docs/board.md` step 6).

**This branch:** brief only. No application code until this brief is approved.

## What and why

The Next.js app in `apps/web` keeps the Supabase session in the browser and sends the access token to the Hono API as `Authorization: Bearer` (`apps/web/src/lib/api.ts`, `@sm/api-client`). A browser on another origin cannot do that today: the API has no CORS setup, and a preflight `OPTIONS` to `/v1/*` hits `auth()` and returns 401 (`apps/api/src/app.ts`, `apps/api/src/middleware/auth.ts`). Staging also has no Render service for the web app (`render.yaml` is the API only).

This change lets a listed browser origin call the API, and records the staging web service in the blueprint. CORS does not replace auth.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. `WEB_ORIGINS` is a comma-separated list of exact origins, parsed and validated in `apps/api/src/config.ts`. Trim each entry and drop empty ones. Empty or unset means no cross-site access (the default). Reject `*` and any wildcard. Normalize each origin to `scheme://host[:port]` with no path or trailing slash, and reject anything with a path. When `NODE_ENV=production` (this includes staging: `DEPLOY_ENV=staging` still sets `NODE_ENV=production`), accept only `https://` origins, and fail fast at startup with a clear config error otherwise. Config errors name the variable and never print values, as `loadConfig` already does.
- A2. CORS middleware is registered first on `createApp`, before request id, logging, and auth, so a preflight `OPTIONS` is answered. Today those requests get 401. Allow request headers `Authorization`, `Content-Type`, `Idempotency-Key`. Allow methods `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` (the methods the routes use, plus `OPTIONS`). Credentials off: no `Access-Control-Allow-Credentials`. `Access-Control-Max-Age: 600`. `Vary: Origin`.
- A3. A listed origin's preflight returns 204 with `Access-Control-Allow-Origin` equal to that origin, the allowed headers, the methods, and Max-Age 600, and no credentials header. A GET from a listed origin carries `Access-Control-Allow-Origin`.
- A4. An unlisted origin gets no `Access-Control-*` headers, including look-alikes such as the listed origin + `.evil.com`, a different scheme, and a different port. The request continues through the normal auth flow. Empty `WEB_ORIGINS` gets no CORS headers.
- A5. An `OPTIONS` preflight is not blocked by auth. A non-`OPTIONS` request without a token from a listed origin is still 401.
- A6. `render.yaml` adds `WEB_ORIGINS` to the existing API service as `sync: false`, and adds web service `sideline360-staging-web` as specified below. YAML validates. `deploy/staging/api.env.example` and `deploy/staging/web.env.example` list the new names with no values. `docs/staging.md` has a short section on how `WEB_ORIGINS` and the web service are set.
- A7. API unit tests cover (a)–(f) below. `pnpm --filter @sm/api typecheck` and lint pass. Full `scripts/verify` is not required for this brief.

## Out of scope

- Changing sign-in, JWT checks, RLS, or who can read whose data.
- Cookie sessions, `Access-Control-Allow-Credentials`, or a wildcard origin.
- Filling Render dashboard values, syncing the blueprint, deploying, or touching staging or production.
- Web feature screens, public listings, Stripe web pay, and browser link pages (other ADR 0035 follow-ups).
- Setting `NEXT_PUBLIC_DEV_SESSION` on the staging web service.

## What changes

Reuse: `loadConfig` / `ConfigError` in `apps/api/src/config.ts`; `createApp` in `apps/api/src/app.ts`; existing unit-test style (`createApp` with fake deps, as in `apps/api/test/unit/aasa.test.ts`); Hono's `cors` from the `hono` package already in `@sm/api` (`hono/cors`); `render.yaml` comment style; `deploy/staging/api.env.example`.

- **Data:** none.
- **API:** new optional env `WEB_ORIGINS`. Parsed set on `Config` (for example `webOrigins: string[]`). CORS on every route. No contract change. No new npm dependency.
- **Screens:** none.
- **New files (implementation):** CORS helper if needed (for example `apps/api/src/middleware/cors.ts`); `apps/api/test/unit/cors.test.ts` and config cases; `deploy/staging/web.env.example`. Map any new `apps/api/src` file in `e2e/selection/areas.ts` if it is not already covered (`config.ts` and `middleware/**` already map to `shared`).
- **New component, token, colour, font, image, or dependency:** none.

### Config

`WEB_ORIGINS` optional string. Split on commas, trim, drop empty entries. Empty or unset → empty set.

Reject:

- `*`
- any value containing `*`
- a value that is not a URL origin
- a path other than empty or `/` after parse (then store `url.origin`, which has no trailing slash)
- in `NODE_ENV=production`: any origin whose scheme is not `https:`

`http://` origins are allowed only when `NODE_ENV` is not `production` (local and test).

Startup uses the same fail-fast path as other config errors (`apps/api/src/index.ts`).

### CORS middleware

Register first in `createApp`. Use Hono's `cors` with an `origin` function that returns the request origin only when it is an exact member of the parsed set, or a small custom middleware. Never regex or suffix matching. Never leave Hono's default `origin: '*'` in place.

Hono's `cors` still writes `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers`, and `Access-Control-Max-Age` on `OPTIONS` even when the origin is rejected, and it defaults `origin` to `*`. Implementation must not do that: an unlisted origin gets no `Access-Control-*` headers. Wrap or replace as needed so A4 holds.

A listed origin's preflight returns 204 with the headers in A2/A3. Credentials stay off (`credentials` unset or false).

Unlisted origin: no `Access-Control-*` headers. Non-`OPTIONS` continues through auth (missing token → 401). `OPTIONS` is not blocked by auth.

### Tests (API unit / route)

- (a) a listed origin's preflight gets 204 with Allow-Origin equal to that origin, the allowed headers, the methods and Max-Age 600, and no credentials header;
- (b) a GET from a listed origin carries `Access-Control-Allow-Origin`;
- (c) an unlisted origin, including look-alikes such as the listed origin + `.evil.com`, a different scheme and a different port, gets no `Access-Control-*` headers;
- (d) an empty `WEB_ORIGINS` gets no headers;
- (e) config rejects `*`, wildcards, origins with paths, and `http://` origins in a production-like config;
- (f) an `OPTIONS` preflight is not blocked by auth, while a non-`OPTIONS` request without a token from a listed origin is still 401.

Do not pin whole header lists beyond what (a)–(f) name. Do not run the full `scripts/verify`.

### `render.yaml`

Match the existing file's style. No secret values. No prices in new comments.

On the existing API service, add:

```yaml
      - key: WEB_ORIGINS
        sync: false
```

Add a second service:

- `type: web`
- `name: sideline360-staging-web`
- `runtime: node`
- `region: oregon`
- `plan: starter`
- `branch: main`
- `autoDeploy: true`
- PR previews off (omit `previews`; Render leaves pull request previews disabled unless `previews.generation` is set)
- `buildCommand: corepack enable && pnpm install --frozen-lockfile && pnpm --filter @sm/web build`
- `startCommand: pnpm --filter @sm/web start`
- `envVars`: `PORT=3000`, `NODE_ENV=production`, and `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as `sync: false`
- YAML comment: `NEXT_PUBLIC_*` values are built into the bundle, so changing one needs a redeploy, and `NEXT_PUBLIC_DEV_SESSION` is never set on this service

Validate the YAML.

### Env examples and docs

- `deploy/staging/api.env.example`: add `WEB_ORIGINS=` with a comment (comma-separated exact origins; empty means no browser origin). No real host.
- `deploy/staging/web.env.example`: same shape as the other staging examples. Names only: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Comment that `NEXT_PUBLIC_DEV_SESSION` is never set on the staging web service.
- `docs/staging.md`: short section on setting `WEB_ORIGINS` on the API to the web service origin, and on the web service env names. Owner fills dashboard values. This brief does not sync or deploy.

Public repo: no prices, no real names, no secret values, no private URLs beyond what `render.yaml` already shows.

## Security review

- **CORS is not auth.** A listed origin only lets the browser read the response. Every non-`OPTIONS` `/v1` request still needs a valid bearer token. RLS still decides what that user sees.
- **Bearer tokens only.** The web app already sends `Authorization: Bearer`. No cookie session for API auth (`apps/web/CLAUDE.md`).
- **Credentials off.** Do not send `Access-Control-Allow-Credentials`. Do not use cookie auth for the API.
- **No wildcard.** Reject `*` and any wildcard in `WEB_ORIGINS`. Do not use Hono's default `origin: '*'`.
- **Exact-match origins.** Compare the request `Origin` to the parsed set. No regex, no suffix match, no "listed origin + `.evil.com`".
- **Preflight before auth, with no auth bypass for non-OPTIONS requests.** CORS runs first so `OPTIONS` is not 401. A GET, POST, PUT, PATCH, or DELETE without a token is still 401, including from a listed origin.

## Open questions

None. The design above is the one to build after approval.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Confirm spec number 169 is free on `main` and remote branches (highest numbered branch: `168-member-club-landing`)
- [x] Write this brief
- [ ] Wait for approval before any application code

### Changed after approval

### Deferred

- Filling `WEB_ORIGINS` and the web `NEXT_PUBLIC_*` values, and creating the Render services: owner, after merge.
- Full `scripts/verify`: not in this brief's check list.
