# 168 — Member club landing: public branding, my workspaces, deep-link resolve

**Lane:** full — sign-in, who can read whose data, and tenant isolation (`docs/rules.md` risky areas; principles I, II).

Card: #68

**Card:** #68 (child of #35). Spec folder `specs/168-member-club-landing`. Context: `specs/135-sign-in-roles/brief.md` on branch `135-sign-in-roles` at `534f681`.

**This branch:** brief only. No application code, no migration, no tests. Approval of this brief comes before any build.

The board could not be reached from this session, so `scripts/board start 68` was skipped (`docs/board.md` step 6). Card #68 is open on the public tracker.

## What and why

After sign-in, a person needs the clubs they belong to and the roles they hold there. Opening a club link needs that club's public name, logo and colours, and nothing else. Card #35's mobile brief waits on three Hono endpoints that `main` does not have yet: `GET /v1/me` returns counts, not memberships (`apps/api/src/db/queries/me.ts`); `app.organization` has no slug, logo or colour columns (`010_catalog_guards.sql`); every `/v1` route today runs auth, the default adult rate limit, the profile gate, and `Cache-Control: no-store` (`apps/api/src/app.ts`). Find-a-club reads (`GET /v1/clubs/orgs/:orgId`) need a signed-in adult and return listing fields, not branding.

This brief adds the three endpoints, the slug and branding data they need, and the access tests. Phone join screens stay in brief 135.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. `GET /v1/public/orgs/:slug/branding` needs no sign-in. A published, approved club returns 200 with only `slug`, `name`, `logoUrl` and `colors`. The body has no member count, no membership, no staff, no child, no listing town, and no season or fee field. A slug that is unknown, malformed, unpublished, or not approved returns 404 `not_found` with the same body. Those four cases are indistinguishable.
- A2. The branding route is rate limited by client address. Over the limit returns 429 `rate_limited` with `Retry-After`. A 200 may be cached as public branding; 404 and 429 are `no-store`.
- A3. `GET /v1/me/workspaces` needs a signed-in adult with a profile. It returns only that caller's own active club memberships and the role key and label of each. Another adult's memberships, and every membership in a club the caller does not belong to, are absent. An ended membership is absent. A caller with no memberships gets 200 and an empty list.
- A4. `POST /v1/me/deep-links/resolve` needs a signed-in adult with a profile. It validates the body. Malformed JSON returns 400 `bad_request`. A missing or invalid field, or an unknown `targetType`, returns 422 `validation_failed`. A `join` target for a published, approved club returns 200 with public branding only, including when the caller is not a member. Any other target in a club the caller is not an active member of returns 404 `not_found`, the same as a target that does not exist. The 404 body names no club, role, child or team.
- A5. Resolve never grants a role the caller does not hold, never creates a membership, and never returns more than public branding to a non-member. A member who holds a role in that club but not the role the target needs still gets 404 `not_found` (existing read-gate rule: permission not held is 404). No new error code is added.
- A6. Unauthenticated calls to the two `/v1/me/...` routes return 401 `unauthenticated`. A signed-in caller with no profile gets 409 `profile_required` on those two routes. Branding stays open without a profile.
- A7. pgTAP proves, with at least two clubs, that workspaces and membership reads return no other tenant's rows. New tables and columns join the persona × table matrix. Branding is read only through a column-limited definer function.
- A8. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Phone or web screens, `parseIncomingUrl`, role tab shells, the role switcher, Permission-Denied, and `Toast.tsx` (brief 135).
- Confirming `/join/:slug` as the live join path, and changing `/r` (proposal only, below).
- Uploading a logo, an admin branding editor, and writing colours from the app. This brief stores nullable branding fields and returns them.
- Multi-club switching UI, league workspaces, and listing League Admin in a switcher.
- Changing `GET /v1/me`, find-a-club search, or registration-link lookup.
- Adding `forbidden` to `packages/contracts/src/errors.ts`.
- Editing `docs/rules.md` or `docs/adr/`. Applying anything to a hosted database.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** unique `app.organization.slug`; table `app.org_branding` (`organization_id`, `logo_url`, `primary_color`, `accent_color`) with RLS on and no `authenticated` table policy. Existing clubs receive a slug derived from the name, made unique. Logo and colours stay null until a later brief sets them. Catalog column pins and the persona × table matrix are updated in the same change. Writes to slug or branding, if added later, go through `app.*` commands and write audit entries.
- **API:** the three routes below, contracts in `packages/contracts`, query helpers, and an areas.ts map line for each new source file. `GET /v1/me` is unchanged.
- **Screens:** none.
- **Links (proposal, pending owner confirmation):** canonical join path `/join/:slug`. Existing `/r` links keep working and redirect to that path. Today's `/r` carries a season sign-up code in the fragment (`packages/contracts/src/links.ts`); a redirect must keep that code available to sign-up. This API brief does not implement the path or the redirect.

## Join path (proposal)

Canonical join path: `/join/:slug`. `/r` redirects to it. **Pending owner confirmation.** Until that confirmation, this brief does not change link parsing or the links host.

## Interfaces

Error envelope is today's `{ "error": { "code", "message", "fields"? } }`. Codes below already exist in `packages/contracts/src/errors.ts`. Messages stay the fixed strings in `apps/api/src/db/errors.ts`.

| Route | Auth | Success | Errors |
| --- | --- | --- | --- |
| `GET /v1/public/orgs/:slug/branding` | none | 200 `PublicOrgBranding` | 404 `not_found`; 429 `rate_limited` |
| `GET /v1/me/workspaces` | required | 200 `MyWorkspacesResponse` | 401 `unauthenticated`; 409 `profile_required`; 429 `rate_limited` |
| `POST /v1/me/deep-links/resolve` | required | 200 `DeepLinkResolveResponse` | 400 `bad_request`; 401 `unauthenticated`; 404 `not_found`; 409 `profile_required`; 422 `validation_failed`; 429 `rate_limited` |

`PublicOrgBranding`: `{ slug, name, logoUrl: string \| null, colors: { primary: string \| null, accent: string \| null } }`. Hex colours when set. No other key.

`MyWorkspacesResponse`: `{ workspaces: [{ organizationId, organizationName, slug, memberships: [{ membershipId, roleKey, roleLabel, scope }] }] }`. `roleKey`, `roleLabel` and `scope` come from `app.role`. Server code does not compare a role key to a literal (ADR 0015). Only `status = 'active'` rows for `authz.current_adult_id()`.

`DeepLinkResolveRequest`: `{ targetType, slug?, organizationId?, resourceId?, currentOrganizationId?, currentRole? }`. Allowed `targetType` values: `join`, `home`, `event`, `chat`, `team`, `registration`. `join` requires `slug`. Other types require `organizationId` or `slug`. `event`, `chat`, `team` and `registration` require `resourceId`. Unknown `targetType` is 422, field `targetType`.

`DeepLinkResolveResponse` is one of:

- `{ kind: "public", branding: PublicOrgBranding }` — only for `targetType: "join"` when the club is published and approved.
- `{ kind: "member", organizationId, teamId: uuid \| null, activeRole, needsRoleSwitch, targetType }` — only when the caller holds an active membership in that club and a held role that can open the target. `activeRole` is a role key the caller holds. `currentRole` is used only when the caller holds it; otherwise it is ignored.

A non-member calling resolve for `join` learns the same public branding as the branding route, and nothing more. A non-member calling resolve for any other target gets 404. Resolve does not create a membership.

### Mount, rate limit, cache

`/v1/public/orgs/:slug/branding` is mounted on `/v1` outside `auth`, the default adult rate limit, the profile gate, and the blanket `/v1` `no-store` hook. It uses the same client-address rule as unauthenticated 401 counting (`pickClientAddress`, `TRUST_PROXY_HOPS`). New rules `PUBLIC_BRANDING_RULES`: 30 requests per minute and 300 per day per address, matching `CLUB_SEARCH_RULES`. Over the limit: 429 `rate_limited` and `Retry-After`.

Branding 200: `Cache-Control: public, max-age=60`. Branding 404 and 429: `Cache-Control: no-store`. A club that is unpublished stays unpublished in the database at once; a cached 200 may last up to 60 seconds.

`GET /v1/me/workspaces` and `POST /v1/me/deep-links/resolve` stay on the authenticated `/v1` stack: auth, default 120 requests per minute per adult, profile gate, `Cache-Control: no-store`.

Logs keep the existing allowlist: request id, method, route pattern, status, duration, adult id, error code. Slug, body and branding values are not logged.

## Plan

**Approach.** Add slug and a closed branding table. Read branding through one definer function that returns a row only when the club is approved and `app.org_listing.is_public`. Read workspaces as the caller: `membership_select` already lets an adult read their own membership rows; club name and slug for those rows come from a column-limited definer read, because `organization_select` is limited to admin-area clubs and a coach reads club name today through `app.my_coached_teams()`. Resolve runs as the caller, checks membership with `authz` and active `app.membership`, and for `join` reuses the branding function. Chosen not to build: screens, logo upload, a `forbidden` code, widening `organization_select`, putting branding behind sign-in, returning listing or season fields on the branding route.

**Public branding read.** `app.public_org_branding(p_slug text)` is `STABLE SECURITY DEFINER`, `search_path = ''`, granted to `api_service` for the unauthenticated route. It does not call `app.require_reader()`. It returns no row when the slug is missing, the club is not approved, or the listing is missing or not public. The API maps no row to 404 `not_found`. `anon` has no table grant.

**Workspaces read.** `GET /v1/me/workspaces` runs `asCaller`. The query filters `adult_id = authz.current_adult_id()` and `status = 'active'`. A second club in the fixture must not appear. League memberships are omitted.

**Resolve.** Order of refusals: auth, profile, rate limit, JSON, schema (including unknown `targetType`), then lookup. Unknown club, unpublished club, non-member on a member target, missing resource, and member without the needed permission all become 404 `not_found`. `join` on a published approved club returns public branding even when the caller has no membership.

**Parent workspaces.** A guardian is not an `app.membership` row. This brief returns stored memberships only. Whether a later change adds a derived parent workspace is an open question.

### Rules kept

- **I.** Two clubs in fixtures. Branding, workspaces and resolve never return another club's member rows. Cross-club member targets are 404. New table `app.org_branding` has RLS on and joins the matrix. No implicit cross-org grant.
- **II.** Branding and public resolve carry no personal field. Workspaces carry the caller's own membership ids and role labels only. Logs omit slug, body and names.
- **IV.** This brief adds reads. A migration that backfills slugs writes one audit entry per changed club if the unaudited-change guard requires it; application roles still cannot edit audit rows.
- **XI / XIII.** No screen in this brief. Phone join screens stay in brief 135 and follow `docs/design.md`.

### Tests first

A separate agent writes these before any route, query or migration. Two clubs, two adults. Tests assert behaviour and status, not wording.

1. **pgTAP branding.** `app.public_org_branding` returns name, slug, logo and colours for a published approved club. Unpublished, unapproved, unknown and malformed slugs return no row. The function returns no member count and no other club's row. `authenticated` and `anon` cannot select `app.org_branding`. Matrix and catalog guards include the new table and `slug`.
2. **pgTAP workspaces / RLS.** Adult A in club A reads A's active memberships only. Adult B in club B reads none of A's rows. An ended membership is hidden. Selecting `app.membership` as A still cannot read B's rows. Two clubs in the fixture.
3. **API branding.** No `Authorization` header: 200 for a published approved slug. Unknown, unpublished, unapproved and malformed slug: 404 `not_found`, same error body. Body keys are only `slug`, `name`, `logoUrl`, `colors`. 429 after the branding limit, with `Retry-After`. 200 has `Cache-Control: public, max-age=60`; 404 has `no-store`.
4. **API workspaces.** 200 lists only the caller's clubs and roles. Club B's membership is absent. Empty list when the caller has no membership. 401 without a token. 409 `profile_required` without a profile. 429 on the default adult limit. `Cache-Control: no-store`.
5. **API resolve.** 200 `kind: "public"` for `join` when the caller is not a member. 200 `kind: "member"` when the caller holds a fitting role. Non-member on `home` / `event` / `chat` / `team` / `registration`: 404, same as an unknown id. Unknown `targetType`: 422 `validation_failed`. Malformed JSON: 400 `bad_request`. Missing `slug` on `join`: 422. 401 without a token. 409 without a profile. Body of 404 has no club name, role, child or team. Resolve writes no membership row.

### Security review

The implementation review checks: branding is unauthenticated, rate limited, and returns only the four public fields; unpublished, unapproved, unknown and malformed slugs share one 404; branding is not read by widening `organization_select`; workspaces cannot return another adult's or another club's memberships; resolve gives a non-member nothing beyond public branding on `join` and 404 otherwise; unknown `targetType` is 422; no new error code; logs omit slug and bodies; RLS and the persona matrix cover `app.org_branding` and `slug`; two-club fixtures.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for auth, clubs and the new routes, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows stay with brief 135; this brief adds no screen.

**Unverified.** Whether any hosted club already needs a stable slug. Count that on the local seed, not on a hosted database. Logo files and colour values are unset on `main`.

## Open questions

Only the owner can settle these. Recommended answers are marked.

1. **Join path.** Recommended: confirm `/join/:slug` as the canonical join path, with `/r` redirecting to it and keeping the season sign-up code. Until then the path stays a proposal.
2. **Parent in workspaces.** Recommended: this brief returns stored memberships only. A derived parent workspace, if the switcher needs it, is a later brief.
3. **Member without the target role.** Recommended: 404 `not_found`, matching the existing read gate. Brief 135 asked for 403 `forbidden`; that code is not in the enum and is not added here.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, card #68, card #35, brief 135 at `534f681`, briefs 164 and 146, the Hono `/v1` stack, error enum, rate limiter, listings, membership RLS, and link parser.
- [x] Brief written for card #68. No application code, no migration, no tests.
- [ ] Approval of this brief
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Phone join, switcher and Permission-Denied screens: brief 135.
- Confirming `/join/:slug` and the `/r` redirect.
- Logo upload and branding editor.
- Derived parent workspaces.
- League workspaces.
