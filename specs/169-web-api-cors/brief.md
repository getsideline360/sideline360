# 169 — Web app can call the API from a browser on staging

**Lane:** quick

Card: #44

Follow-up to ADR 0035 (web app in `apps/web`). Spec 144 left API CORS and staging web deploy notes out of scope. ADR 0035 is Accepted on `web-adr` (PR #61); `docs/adr/0035-web-app-nextjs.md` is not on this commit of `main`. `apps/web` is on `main` after PR #63.

## What and why

The Next.js app in `apps/web` keeps the Supabase session in the browser and sends the access token to the Hono API as `Authorization: Bearer` (`apps/web/src/lib/api.ts`, `@sm/api-client`). A browser on another origin cannot do that today: the API has no CORS setup, and a preflight `OPTIONS` to `/v1/*` hits `auth()` and returns 401 (`apps/api/src/app.ts`, `apps/api/src/middleware/auth.ts`).

Staging already has a web service in the Render dashboard (`sideline360-staging-web` at https://sideline360-staging-web.onrender.com). It is not in `render.yaml`. The API still needs `WEB_ORIGINS` and CORS so that origin can call the API. CORS does not replace auth.

## Done when

- A1. `WEB_ORIGINS` is a comma-separated list of exact origins, parsed and validated in `apps/api/src/config.ts`. Trim each entry and drop empty ones. Empty or unset means no cross-site access (the default). Reject `*` and any wildcard. Normalize each origin to `scheme://host[:port]` with no path or trailing slash, and reject anything with a path. When `NODE_ENV=production` (this includes staging: `DEPLOY_ENV=staging` still sets `NODE_ENV=production`), accept only `https://` origins, and fail fast at startup with a clear config error otherwise. Config errors name the variable and never print values, as `loadConfig` already does.
- A2. CORS middleware is registered first on `createApp`, before request id, logging, and auth. A preflight is an `OPTIONS` request that carries both `Origin` and `Access-Control-Request-Method`. Allow request headers `Authorization`, `Content-Type`, `Idempotency-Key`. Allow methods `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`. Credentials off: no `Access-Control-Allow-Credentials`. `Access-Control-Max-Age: 600`. `Vary: Origin`. `Access-Control-Expose-Headers` is never sent.
- A3. A listed origin's preflight returns 204 with `Access-Control-Allow-Origin` equal to that origin, the allowed headers, the methods, and Max-Age 600, and no credentials header and no `Access-Control-Expose-Headers`. A GET from a listed origin carries `Access-Control-Allow-Origin` and no `Access-Control-Expose-Headers`.
- A4. An unlisted origin's preflight is answered by the middleware with 204, an empty body, and no `Access-Control-*` headers. It never reaches auth or the routes. An unlisted origin's non-preflight request gets no `Access-Control-*` headers and continues through the normal auth flow. Look-alikes such as the listed origin + `.evil.com`, a different scheme, and a different port count as unlisted. Empty `WEB_ORIGINS` gets no CORS headers.
- A5. A listed-origin preflight is not blocked by auth. Any `OPTIONS` missing `Origin` or `Access-Control-Request-Method` goes through the normal pipeline unchanged (today that is 401 on `/v1` without a token). A non-`OPTIONS` request without a token from a listed origin is still 401.
- A6. `render.yaml` adds only `WEB_ORIGINS` with `sync: false` on the existing API service (no web service in the blueprint: the dashboard service already exists, and adding it here could make a blueprint sync create a duplicate). YAML validates. `deploy/staging/api.env.example` and `deploy/staging/web.env.example` list the new env names with no values. `docs/staging.md` documents `WEB_ORIGINS`, the dashboard web service, and staging settings as below.
- A7. API unit tests cover (a)–(f) below. `scripts/verify --quick` and the API integration files listed by `scripts/verify --e2e-plan` pass. Full `scripts/verify` is not required for this brief.

## Out of scope

- Changing sign-in, JWT checks, RLS, or who can read whose data.
- Cookie sessions, `Access-Control-Allow-Credentials`, a wildcard origin, or sending `Access-Control-Expose-Headers`.
- Creating the staging web service or changing its dashboard settings (build, start, env, region, plan).
- Adding the web service to `render.yaml` or any other blueprint change beyond `WEB_ORIGINS` on the API.
- Filling Render dashboard values, syncing the blueprint, deploying, or touching staging or production.
- Web feature screens, public listings, Stripe web pay, and browser link pages (other ADR 0035 follow-ups).
- Setting `NEXT_PUBLIC_DEV_SESSION` on the staging web service.

## What changes

Reuse: `loadConfig` / `ConfigError` in `apps/api/src/config.ts`; `createApp` in `apps/api/src/app.ts`; existing unit-test style (`createApp` with fake deps, as in `apps/api/test/unit/aasa.test.ts`); `render.yaml` comment style; `deploy/staging/api.env.example`.

- **Data:** none.
- **API:** new optional env `WEB_ORIGINS`. Parsed set on `Config` (`webOrigins: string[]`). CORS on every route. No contract change. No new npm dependency.
- **Screens:** none.
- **New files:** `apps/api/src/middleware/cors.ts`; `apps/api/test/unit/cors.test.ts`; `deploy/staging/web.env.example`. `middleware/**` already maps to `shared` in `e2e/selection/areas.ts`.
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

Register first in `createApp`. Custom middleware with exact matching against the parsed set. Never regex or suffix matching. Never a wildcard origin.

A preflight is `OPTIONS` with both `Origin` and `Access-Control-Request-Method`. The middleware answers every preflight itself with 204 and an empty body, and does not call auth or the routes. Listed origin: the allow headers in A2/A3. Unlisted origin: no `Access-Control-*` headers.

Any `OPTIONS` that lacks either of those two headers is not a preflight and continues through the normal pipeline.

Credentials stay off. `Access-Control-Expose-Headers` is never sent, so browser code on another origin cannot read `Retry-After` or `X-Request-Id`. `packages/api-client` does not read those headers today.

Unlisted non-preflight: no `Access-Control-*` headers; missing token on `/v1` is still 401.

### Tests (API unit / route)

- (a) a listed origin's preflight gets 204 with Allow-Origin equal to that origin, the allowed headers, the methods and Max-Age 600, and no credentials header and no `Access-Control-Expose-Headers`;
- (b) a GET from a listed origin carries `Access-Control-Allow-Origin` and no `Access-Control-Expose-Headers`;
- (c) an unlisted origin, including look-alikes such as the listed origin + `.evil.com`, a different scheme and a different port, gets no `Access-Control-*` headers; an unlisted-origin preflight gets 204 with no `Access-Control-*` headers, and auth and routes are not invoked;
- (d) an empty `WEB_ORIGINS` gets no headers;
- (e) config rejects `*`, wildcards, origins with paths, and `http://` origins in a production-like config;
- (f) a listed-origin preflight is not blocked by auth, while a non-`OPTIONS` request without a token from a listed origin is still 401; an `OPTIONS` missing `Origin` or `Access-Control-Request-Method` goes through the normal pipeline (401 on `/v1` without a token).

Do not pin whole header lists beyond what (a)–(f) name. Do not run the full `scripts/verify`.

### `render.yaml`

Match the existing file's style. No secret values. No Render service ids in the repo.

On the existing API service only, add:

```yaml
      - key: WEB_ORIGINS
        sync: false
```

Do not add `sideline360-staging-web` (or any web service) to the blueprint. It already exists in the dashboard; listing it in `render.yaml` could make a blueprint sync try to create a second service.

Validate the YAML after the edit.

### Env examples and docs

- `deploy/staging/api.env.example`: add `WEB_ORIGINS=` with a comment (comma-separated exact origins; empty means no browser origin). Name only, no value.
- `deploy/staging/web.env.example`: same shape as the other staging examples. Names only: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Comment that `NEXT_PUBLIC_DEV_SESSION` is never set on the staging web service.
- `docs/staging.md`: add a section that covers:
  - On staging, set the API's `WEB_ORIGINS` to `https://sideline360-staging-web.onrender.com` (the browser origin for the dashboard web app).
  - The staging web app is managed in the Render dashboard, not in `render.yaml`, as service `sideline360-staging-web` at https://sideline360-staging-web.onrender.com. Document its settings for reference: Node runtime, region Oregon, starter plan, branch `main`, auto-deploy on, PR previews off, build command `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @sm/web build`, start command `pnpm --filter @sm/web start`, env names `PORT=3000`, `NODE_ENV=production`, `NODE_VERSION=22`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (names only in the example files; values live in the dashboard). Note that `NEXT_PUBLIC_*` values are built into the bundle, so changing one needs a redeploy. Note that `NEXT_PUBLIC_DEV_SESSION` is never set on this service.

This brief does not sync the blueprint or change dashboard env.

Public repo: no prices, no personal names, no secret values.

## Security review

- **CORS is not auth.** A listed origin only lets the browser read the response. Every non-preflight `/v1` request still needs a valid bearer token. RLS still decides what that user sees.
- **Bearer tokens only.** The web app already sends `Authorization: Bearer`. No cookie session for API auth (`apps/web/CLAUDE.md`).
- **Credentials off.** Do not send `Access-Control-Allow-Credentials`. Do not use cookie auth for the API.
- **No wildcard.** Reject `*` and any wildcard in `WEB_ORIGINS`.
- **Exact-match origins.** Compare the request `Origin` to the parsed set. No regex, no suffix match, no "listed origin + `.evil.com`".
- **Preflight before auth, with no auth bypass for other requests.** CORS runs first so a preflight is not 401. An `OPTIONS` that is not a preflight, and every GET, POST, PUT, PATCH, or DELETE without a token, still goes through auth (401 on `/v1` without a token).
- **No `Access-Control-Expose-Headers`.** Cross-origin web code cannot read `Retry-After` or `X-Request-Id`.

## Open questions

None.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Confirm spec number 169 is free on `main` and remote branches (highest numbered branch: `168-member-club-landing`)
- [x] Write this brief
- [x] 2026-12-30: Staging web service exists in dashboard only; blueprint plan is API `WEB_ORIGINS` only
- [x] Brief approved on PR #77
- [x] `WEB_ORIGINS` parsing in `config.ts`
- [x] CORS middleware first on `createApp`
- [x] Unit tests (a)–(f), including unlisted preflight and non-preflight OPTIONS
- [x] `render.yaml` `WEB_ORIGINS` on the API only; env examples; `docs/staging.md`
- [x] `scripts/verify --quick` and `--e2e-plan` integration files

### Changed before approval

- 2026-12-30: dropped adding `sideline360-staging-web` from `render.yaml`; document the existing dashboard service in `docs/staging.md` instead.

### Changed after approval

- 2026-12-30: review on PR #77. Unlisted-origin preflight is 204 with no `Access-Control-*` headers and never reaches auth. `OPTIONS` missing `Origin` or `Access-Control-Request-Method` stays on the normal pipeline. `Access-Control-Expose-Headers` is never sent.

### Deferred

- Owner sets `WEB_ORIGINS` and web `NEXT_PUBLIC_*` in the Render dashboard after merge.
- Full `scripts/verify`: not in this brief's check list.
