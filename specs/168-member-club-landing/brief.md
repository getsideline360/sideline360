# 168 — Member club landing: public branding, my workspaces, deep-link resolve

**Lane:** full — sign-in, who can read whose data, and tenant isolation (`docs/rules.md` risky areas; principles I, II).

Card: #68

**Card:** #68 (child of #35). Spec folder `specs/168-member-club-landing`. Context: `specs/135-sign-in-roles/brief.md` on branch `135-sign-in-roles` at `73b0a3d`.

**This branch:** brief only. No application code, no migration, no tests. Approval of this brief comes before any build.

The board could not be reached from this session, so `scripts/board start 68` was skipped (`docs/board.md` step 6). Card #68 is open on the public tracker.

## What and why

After sign-in, a person needs the clubs they belong to and the roles they hold there. Opening a club link needs that club's public name, logo and colours, and nothing else. Card #35's mobile brief waits on three Hono endpoints that `main` does not have yet: `GET /v1/me` returns counts, not memberships (`apps/api/src/db/queries/me.ts`); `app.organization` has no slug, logo or colour columns (`010_catalog_guards.sql`); every `/v1` route today runs auth, the default adult rate limit, the profile gate, and `Cache-Control: no-store` (`apps/api/src/app.ts`). Find-a-club reads (`GET /v1/clubs/orgs/:orgId`) need a signed-in adult and return listing fields, not branding.

This brief adds the three endpoints, the slug and branding data they need, and the access tests. Phone join screens stay in brief 135. The deep-link status codes and `/r` handling match brief 135. Brief 135 sends a parent to Home from `GET /v1/me/workspaces`, so that list includes a derived parent entry for each club where the caller has parent family access.

## Done when

These are the later implementation checks. This brief does not do them.

- A1. `GET /v1/public/orgs/:slug/branding` needs no sign-in. A published, approved club returns 200 with only `slug`, `name`, `logoUrl` and `colors`. The body has no member count, no membership, no staff, no child, no listing town, and no season or fee field. A slug that is unknown, malformed, unpublished, or not approved returns 404 `not_found` with the same body. Those four cases are indistinguishable.
- A2. The branding route is rate limited by client address. Over the limit returns 429 `rate_limited` with `Retry-After`. A 200 may be cached as public branding; 404 and 429 are `no-store`.
- A3. `GET /v1/me/workspaces` needs a signed-in adult with a profile. It returns only that caller's own active club memberships and the role key and label of each. It also returns one derived parent entry for each club where the caller has parent family access: an active guardianship and an active registration in that club, the same rule spec 137 and resolve use. A parent entry has role `parent`, source `guardian`, no membership id, and only the club id, slug, name and logo. Several children in one club still give one parent entry. If the caller also holds a stored membership in that club, those membership entries are returned too; the parent entry does not replace them. The parent entry is derived on read and writes no stored row. Another adult's memberships, a parent entry for a club the caller has no parent family access in, and every membership in a club the caller does not belong to, are absent. An ended membership is absent. The parent entry is absent when the registration ends, and when the guardianship ends. The response carries no child data. A caller with no membership and no parent family access gets 200 and an empty list.
- A4. `POST /v1/me/deep-links/resolve` needs a signed-in adult with a profile. It validates the body. Malformed JSON returns 400 `bad_request`. A missing or invalid field, or an unknown `targetType`, returns 422 `validation_failed`. A `join` target for a published, approved club returns 200 with public branding only, including when the caller is not a member. A non-member, or an unknown or missing club or target, returns 404 `not_found`. The 404 body is the same for every resource id and names no club, role, child or team.
- A5. A caller who is in the club but does not hold the role the target needs returns 403 `forbidden`. The 403 body is the same for every resource id. Resolve never grants a role the caller does not hold, never creates a membership, and never returns more than public branding to a non-member. Any role field the client sends, including `currentRole` and `currentOrganizationId`, is ignored for access. The role is always read from the caller's stored memberships and parent family access.
- A6. Unauthenticated calls to the two `/v1/me/...` routes return 401 `unauthenticated`. A signed-in caller with no profile gets 409 `profile_required` on those two routes. Branding stays open without a profile.
- A7. pgTAP proves, with at least two clubs, that workspaces, membership reads and derived parent entries return no other tenant's rows. A guardian in club A gets no club B parent entry. The parent entry disappears when the registration ends, and when the guardianship ends. Two children in one club still give one parent entry. New tables and columns join the persona × table matrix. Branding and parent entries are read only through a column-limited definer function.
- A8. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Phone or web screens, `parseIncomingUrl`, role tab shells, the role switcher, Permission-Denied, and `Toast.tsx` (brief 135).
- Confirming `/join/:slug` as the live join path. Changing how the app handles `/r`.
- Uploading a logo, an admin branding editor, writing colours from the app, and computing derived themes.
- Multi-club switching UI, league workspaces, and listing League Admin in a switcher.
- Changing `GET /v1/me`, find-a-club search, or registration-link lookup.
- Shared pagination, Family Profile routes, and notification endpoints.
- API CORS for a browser origin.
- Editing `docs/rules.md` or `docs/adr/`. Applying anything to a hosted database.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** unique `app.organization.slug`; table `app.org_branding` (`organization_id`, `logo_url`, `primary_color`, `accent_color`) with RLS on and no `authenticated` table policy. Existing clubs receive a slug derived from the name, made unique. Logo and colours stay null until a later brief sets them. Catalog column pins and the persona × table matrix are updated in the same change. Writes to slug or branding, if added later, go through `app.*` commands and write audit entries. Spec **136** already plans `slug` and `app.org_branding`; this implementation reuses those columns and that table when they exist, and does not add a second copy.
- **API:** the three routes below, contracts in `packages/contracts`, query helpers, and an areas.ts map line for each new source file. `GET /v1/me` is unchanged. Resolve returns 403 `forbidden` when the caller is in the club and lacks the role. Spec **137** adds `forbidden` (403) to `packages/contracts`. On `main` today that code is not in `packages/contracts/src/errors.ts`. If 137 has not landed, this implementation adds the same code and reuses it. The message is the fixed string brief 135 names for Permission-Denied: `You don't have access to this page.` Keep `not_admin` and `not_managing`.
- **Screens:** none.
- **Links (proposal, pending owner confirmation):** canonical join path `/join/:slug`. Existing `/r` links keep working: the app still reads the code from the fragment and lands on the same sign-up screen as today. Family search is unchanged. This API brief does not implement the path or change `/r`.

## Join path (proposal)

Canonical join path: `/join/:slug`. **Pending owner confirmation.** Existing `/r` links keep working: the app still reads the code from the fragment and lands on the same sign-up screen as today. Family search is unchanged. Until that confirmation, this brief does not change link parsing or the links host.

## Ticket mapping

`docs/` on this branch and on `main` has no `BE-2`, `BE-16` or `BE-25` line. In `specs/` on `main`, the only related ticket lines are spec **136** (BE-1), spec **138** (BE-31 foundation; related to BE-16 for rule 29), and spec **139** (BE-34). Spec **137** is BE-3's brief (card #37) and does not print the ticket id. Brief 135 on `135-sign-in-roles` lists BE-2 and BE-25 as briefs still to be named.

| Ticket | What the ticket covers | Named brief or spec | What 168 covers | No brief yet |
| --- | --- | --- | --- | --- |
| BE-2 | Derived branding and the public join-link endpoint | Spec **136** (BE-1) stores slug and `app.org_branding` and leaves public branding, derived themes, admin branding edits and logo upload to a later branding ticket. Spec **137** returns stored branding on workspaces with `derived` null. | The public branding read `GET /v1/public/orgs/:slug/branding`, and public branding on a `join` resolve. | Derived themes (`app.org_branding_derived`), admin branding PATCH, and logo upload. |
| BE-16 | Shared pagination, permission errors, family profiles, notifications | Spec **138** relates BE-16 to family-profile rule 29 and does not build Family Profile, pagination or notification endpoints. Spec **137** adds the `forbidden` code for same-tenant denials. | Resolve's permission errors only: 403 `forbidden` when the caller is in the club and lacks the role; 404 `not_found` for a non-member or an unknown club or target. | Shared pagination, Family Profile routes, and notification endpoints. |
| BE-25 | Deep-link resolution when the active org or role differs | Spec **137** defers deep-link resolve. Brief 135 consumes the resolve endpoint and leaves the brief to be named. | `POST /v1/me/deep-links/resolve`, including ignoring client role fields and reading the role from stored memberships. | Phone switch, toast and Permission-Denied stay in brief 135. No other BE-25 brief exists. |

Spec **137** also plans `GET /v1/me/workspaces`, with a wider body than this brief. Both lists include parent family access from an active guardianship and an active registration. This brief's parent entry is the narrower shape: role `parent`, source `guardian`, and club id, slug, name and logo only. The two shapes need one agreed body before either is built.

## Interfaces

Error envelope is today's `{ "error": { "code", "message", "fields"? } }`. Codes below already exist in `packages/contracts/src/errors.ts`, except `forbidden`, which spec 137 adds and this brief reuses. Messages stay the fixed strings in `apps/api/src/db/errors.ts`.

| Route | Auth | Success | Errors |
| --- | --- | --- | --- |
| `GET /v1/public/orgs/:slug/branding` | none | 200 `PublicOrgBranding` | 404 `not_found`; 429 `rate_limited` |
| `GET /v1/me/workspaces` | required | 200 `MyWorkspacesResponse` | 401 `unauthenticated`; 409 `profile_required`; 429 `rate_limited` |
| `POST /v1/me/deep-links/resolve` | required | 200 `DeepLinkResolveResponse` | 400 `bad_request`; 401 `unauthenticated`; 403 `forbidden`; 404 `not_found`; 409 `profile_required`; 422 `validation_failed`; 429 `rate_limited` |

`PublicOrgBranding`: `{ slug, name, logoUrl: string \| null, colors: { primary: string \| null, accent: string \| null } }`. Hex colours when set. No other key.

`MyWorkspacesResponse`: `{ workspaces: WorkspaceEntry[] }`.

A stored membership entry is `{ organizationId, organizationName, slug, logoUrl, membershipId, roleKey, roleLabel, scope }`. `roleKey`, `roleLabel` and `scope` come from `app.role`. Server code does not compare a role key to a literal (ADR 0015). Only `status = 'active'` rows for `authz.current_adult_id()`. `logoUrl` is the club logo, or null.

A parent entry is `{ organizationId, organizationName, slug, logoUrl, role: "parent", source: "guardian" }`. It has no `membershipId` and no child field. There is exactly one parent entry per club. Parent is not a stored `app.role` row. The entry is derived on read from an active guardianship and an active registration in that club. A stored membership in the same club remains its own entry.

`DeepLinkResolveRequest`: `{ targetType, slug?, organizationId?, resourceId?, currentOrganizationId?, currentRole? }`. Allowed `targetType` values: `join`, `home`, `event`, `chat`, `team`, `registration`. `join` requires `slug`. Other types require `organizationId` or `slug`. `event`, `chat`, `team` and `registration` require `resourceId`. Unknown `targetType` is 422, field `targetType`. `currentRole`, `currentOrganizationId`, and any other role field are ignored for access.

`DeepLinkResolveResponse` is one of:

- `{ kind: "public", branding: PublicOrgBranding }` — only for `targetType: "join"` when the club is published and approved.
- `{ kind: "member", organizationId, teamId: uuid \| null, activeRole, needsRoleSwitch, targetType }` — only when the caller is in that club and holds a role that can open the target. `activeRole` is a role the caller holds, read from stored memberships or from parent family access. `needsRoleSwitch` is decided from that held access and the role the target needs.

A non-member calling resolve for `join` learns the same public branding as the branding route, and nothing more. A non-member calling resolve for any other target gets 404. A caller in the club without the needed role gets 403. Resolve does not create a membership.

A caller is in the club when they hold an active `app.membership` there, or parent family access: an active guardianship and an active registration in that club, the same parent access spec 137 lists on workspaces.

### Mount, rate limit, cache

`/v1/public/orgs/:slug/branding` is mounted on `/v1` outside `auth`, the default adult rate limit, the profile gate, and the blanket `/v1` `no-store` hook. It uses the same client-address rule as unauthenticated 401 counting (`pickClientAddress`, `TRUST_PROXY_HOPS`). New rules `PUBLIC_BRANDING_RULES`: 30 requests per minute and 300 per day per address, matching `CLUB_SEARCH_RULES`. Over the limit: 429 `rate_limited` and `Retry-After`.

Branding 200: `Cache-Control: public, max-age=60`. Branding 404 and 429: `Cache-Control: no-store`. A club that is unpublished stays unpublished in the database at once; a cached 200 may last up to 60 seconds.

`GET /v1/me/workspaces` and `POST /v1/me/deep-links/resolve` stay on the authenticated `/v1` stack: auth, default 120 requests per minute per adult, profile gate, `Cache-Control: no-store`.

Logs keep the existing allowlist: request id, method, route pattern, status, duration, adult id, error code. Slug, body and branding values are not logged.

## Plan

**Approach.** Add slug and a closed branding table, or reuse them from spec 136 when that migration has landed. Read branding through one definer function that returns a row only when the club is approved and `app.org_listing.is_public`. Read workspaces as the caller: `membership_select` already lets an adult read their own membership rows; club name, slug and logo for those rows, and each derived parent entry, come from a column-limited definer read, because `organization_select` is limited to admin-area clubs and a coach reads club name today through `app.my_coached_teams()`. Resolve runs as the caller, checks club access from stored memberships and parent family access, and for `join` reuses the branding function. Chosen not to build: screens, logo upload, derived themes, widening `organization_select`, putting branding behind sign-in, returning listing or season fields on the branding route, CORS, pagination, Family Profile routes, and notifications.

**Public branding read.** `app.public_org_branding(p_slug text)` is `STABLE SECURITY DEFINER`, `search_path = ''`, granted to `api_service` for the unauthenticated route. It does not call `app.require_reader()`. It returns no row when the slug is missing, the club is not approved, or the listing is missing or not public. The API maps no row to 404 `not_found`. `anon` has no table grant.

**Workspaces read.** `GET /v1/me/workspaces` runs `asCaller`. Stored memberships filter `adult_id = authz.current_adult_id()` and `status = 'active'`. Parent entries come from one `SECURITY DEFINER` read, `search_path = ''`, that returns a club only when the caller has an active guardianship and an active registration in that club. The read returns club id, slug, name and logo, and no child id, child name, or registration id. It writes no membership, guardianship or registration row. Spec 137 plans `app.my_workspaces()`; this implementation reuses that function when it exists and does not add a second copy. A second club in the fixture must not appear. League memberships are omitted.

**Resolve.** Order of refusals: auth, profile, rate limit, JSON, schema (including unknown `targetType`), then lookup. Client role fields are ignored. Unknown club, unpublished club, non-member on a member target, and missing resource become 404 `not_found`. A caller in the club who lacks the needed role becomes 403 `forbidden`. `join` on a published approved club returns public branding even when the caller has no membership. Every 404 body is the same. Every 403 body is the same.

**Parent workspaces.** A guardian is not an `app.membership` row. Workspaces derive one parent entry per club on read, from an active guardianship and an active registration in that club. The entry is not stored. A coach who is also a guardian of a registered child in that club gets both the stored coach membership and the parent entry. Resolve uses the same parent-family rule, so a parent who lacks the target role gets 403 rather than 404.

### Rules kept

- **I.** Two clubs in fixtures. Branding, workspaces and resolve never return another club's member rows. A guardian in club A gets no club B parent entry. A non-member on a member target is 404. A member without the role is 403. New table `app.org_branding` has RLS on and joins the matrix. No implicit cross-org grant. Access comes from stored memberships and parent family access, not from a role field in the request.
- **II.** Branding and public resolve carry no personal field. Workspaces carry the caller's own membership ids and role labels, and a parent entry with club id, slug, name and logo only. No child data. Logs omit slug, body and names. 403 and 404 bodies carry no child, team or club data.
- **IV.** This brief adds reads. A migration that backfills slugs writes one audit entry per changed club if the unaudited-change guard requires it; application roles still cannot edit audit rows.
- **XI / XIII.** No screen in this brief. Phone join screens stay in brief 135 and follow `docs/design.md`.

### Tests first

A separate agent writes these before any route, query or migration. Two clubs, two adults. Tests assert behaviour and status, not wording.

1. **pgTAP branding.** `app.public_org_branding` returns name, slug, logo and colours for a published approved club. Unpublished, unapproved, unknown and malformed slugs return no row. The function returns no member count and no other club's row. `authenticated` and `anon` cannot select `app.org_branding`. Matrix and catalog guards include the new table and `slug`.
2. **pgTAP workspaces / RLS.** Adult A in club A reads A's active memberships only. Adult B in club B reads none of A's rows. An ended membership is hidden. Selecting `app.membership` as A still cannot read B's rows. Two clubs in the fixture. Parent cases: (a) a guardian in club A gets no club B parent entry; (b) the parent entry disappears when the registration ends, and when the guardianship ends; (c) two children in one club still give one parent entry. The parent read returns no child id or child name, and writes no row. A caller who is a coach and a guardian in the same club gets both entries.
3. **API branding.** No `Authorization` header: 200 for a published approved slug. Unknown, unpublished, unapproved and malformed slug: 404 `not_found`, same error body. Body keys are only `slug`, `name`, `logoUrl`, `colors`. 429 after the branding limit, with `Retry-After`. 200 has `Cache-Control: public, max-age=60`; 404 has `no-store`.
4. **API workspaces.** 200 lists only the caller's clubs and roles. Club B's membership is absent. A guardian sees one parent entry per club, with role `parent`, source `guardian`, no membership id, and only club id, slug, name and logo. Two children in one club still give one parent entry. A coach who is also a guardian gets the stored membership and the parent entry. The body has no child field. Empty list when the caller has no membership and no parent family access. 401 without a token. 409 `profile_required` without a profile. 429 on the default adult limit. `Cache-Control: no-store`.
5. **API resolve.** 200 `kind: "public"` for `join` when the caller is not a member. 200 `kind: "member"` when the caller holds a fitting role. Non-member on `home` / `event` / `chat` / `team` / `registration`: 404 `not_found`. Unknown or missing club or target: 404 `not_found`. Caller in the club without the needed role: 403 `forbidden`. 403 bodies are identical across resource ids. 404 bodies are identical across resource ids. A request that sends a role the caller does not hold does not change access. Unknown `targetType`: 422 `validation_failed`. Malformed JSON: 400 `bad_request`. Missing `slug` on `join`: 422. 401 without a token. 409 without a profile. Body of 403 and 404 has no club name, role, child or team. Resolve writes no membership row. `forbidden` is in the contracts table at 403.

### Security review

The implementation review checks: branding is unauthenticated, rate limited, and returns only the four public fields; unpublished, unapproved, unknown and malformed slugs share one 404; branding is not read by widening `organization_select`; workspaces cannot return another adult's or another club's memberships; a guardian in club A gets no club B parent entry; the parent entry is derived on read through the definer path, writes no row, and carries club id, slug, name and logo only; the parent entry disappears when the registration ends and when the guardianship ends; two children in one club give one parent entry; a stored membership in the same club is still returned; resolve gives a non-member nothing beyond public branding on `join` and 404 otherwise; a member without the role gets 403 `forbidden`; client role fields are ignored; 403 bodies match across resource ids and 404 bodies match across resource ids; unknown `targetType` is 422; logs omit slug and bodies; RLS and the persona matrix cover `app.org_branding` and `slug`; two-club fixtures.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for auth, clubs and the new routes, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows stay with brief 135; this brief adds no screen.

**Unverified.** Whether any hosted club already needs a stable slug. Count that on the local seed, not on a hosted database. Logo files and colour values are unset on `main`.

## Open questions

Only the owner can settle these. Recommended answers are marked.

1. **Join path.** Recommended: confirm `/join/:slug` as the canonical join path. Existing `/r` links keep working: the app still reads the code from the fragment and lands on the same sign-up screen as today. Until then the path stays a proposal.
2. **Workspaces body.** Recommended: agree one body with spec 137 before either endpoint is built. This brief's list is the narrower shape, including the derived parent entry.

## Follow-ups

- Propose a separate card for API CORS for the web app's origin, an ADR 0035 follow-up. Proposal only. This brief adds no CORS code.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, card #68, card #35, brief 135 at `73b0a3d`, briefs 136, 137 and 138 on `main`, briefs 164 and 146, the Hono `/v1` stack, error enum, rate limiter, listings, membership RLS, and link parser.
- [x] Brief written for card #68. No application code, no migration, no tests.
- [x] Aligned resolve status codes, ignored client role fields, and `/r` handling with brief 135. Added ticket mapping and the CORS follow-up proposal.
- [x] Workspaces now return a derived parent entry per club from an active guardianship and an active registration.
- [ ] Approval of this brief
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Phone join, switcher and Permission-Denied screens: brief 135.
- Confirming `/join/:slug`.
- Logo upload, branding editor, and derived themes.
- League workspaces.
- Shared pagination, Family Profile routes, and notifications.
- API CORS for the web app's origin.
