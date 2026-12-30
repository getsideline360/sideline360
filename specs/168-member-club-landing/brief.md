# 168 — Member club landing: public branding, my workspaces, deep-link resolve

**Lane:** full — sign-in, who can read whose data, and tenant isolation (`docs/rules.md` risky areas; principles I, II).

Card: #68

**Card:** #68 (child of #35). Spec folder `specs/168-member-club-landing`. Context: `specs/135-sign-in-roles/brief.md` on branch `135-sign-in-roles` at `c88e1ff`.

**This branch:** this brief and an amendment to `docs/adr/0028-public-club-listings.md` (owner-authorised on PR #71). No application code, no migration, no tests. Approval of this brief comes before any build.

The board could not be reached from this session, so `scripts/board start 68` was skipped (`docs/board.md` step 6). Card #68 is open on the public tracker.

## What and why

After sign-in, a person needs the clubs they belong to and the roles they hold there. Opening a club link needs that club's public name, logo and colours, and nothing else. Card #35's mobile brief waits on three Hono endpoints that `main` does not have yet: `GET /v1/me` returns counts, not memberships (`apps/api/src/db/queries/me.ts`); `app.organization` has no slug, logo or colour columns (`010_catalog_guards.sql`); every `/v1` route today runs auth, the default adult rate limit, the profile gate, and `Cache-Control: no-store` (`apps/api/src/app.ts`). Find-a-club reads (`GET /v1/clubs/orgs/:orgId`) need a signed-in adult and return listing fields, not branding.

This brief adds the three endpoints, the slug and branding data they need, and the access tests. Phone join screens stay in brief 135. The deep-link status codes and `/r` handling match brief 135. `GET /v1/me/workspaces` uses the response body and `app.my_workspaces()` from merged spec **137**; parent family access appears there as `parent` in each organization's `roles` (derived on read, not stored).

## Done when

These are the later implementation checks. This brief does not do them.

- A1. `GET /v1/public/orgs/:slug/branding` needs no sign-in. An approved club set Public returns 200 with only `slug`, `name`, `logoUrl` and `colors`. The body has no member count, no membership, no staff, no child, no listing town, and no season or fee field. `colors.primary` and `colors.accent` come from `brand_primary_hex` and `brand_secondary_hex` on `app.org_branding` (spec **136**). `logoUrl` is null until a storage brief resolves `logo_path`. A slug that is unknown, malformed, not approved, or not Public returns 404 `not_found` with the same body. Private, unapproved and unknown are indistinguishable to the caller.
- A2. The branding route is rate limited by client address. Over the limit returns 429 `rate_limited` with `Retry-After`. A 200 may be cached as public branding; 404 and 429 are `no-store`.
- A3. `GET /v1/me/workspaces` needs a signed-in adult with a profile. It returns the same JSON body as spec **137** (`isPlatformOwner`, `leagues`, `sidelineAssistantAssignments`, `organizations[]`), produced by `app.my_workspaces()`. Each organization lists only the caller's own active memberships and roles, plus `parent` in `roles` when the caller has parent family access: an active guardianship and an active registration in that club, the same rule spec 137 and resolve use. Parent access is derived on read and writes no stored row; several children in one club still give one `parent` role on that organization. If the caller also holds a stored membership in that club, `roles` lists both the membership role keys and `parent`. Another adult's memberships, parent access for a club the caller has no parent family access in, and every organization the caller does not belong to, are absent. Ended memberships are absent. `parent` is absent when the registration ends or the guardianship ends. The response carries no child data. A caller with no membership and no parent family access gets 200 with `organizations: []`.
- A4. `POST /v1/me/deep-links/resolve` needs a signed-in adult with a profile. It validates the body. Malformed JSON returns 400 `bad_request`. A missing or invalid field, or an unknown `targetType`, returns 422 `validation_failed`. A non-member's `join` on an approved Public club returns 200 with public branding only. A member resolving `join` for their own club gets `kind: "member"` pointed at home. A non-member on any other target, or an unknown or missing club or target for that caller, returns 404 `not_found`. The 404 body is the same for every resource id and names no club, role, child or team. A `resourceId` belonging to another club, sent with the caller's own club, is 404, the same as a missing resource.
- A5. A caller who is in the club but does not hold the role the target needs returns 403 `forbidden`. The role check runs before resource lookup, so 403 applies for every `resourceId`, real or unknown. The 403 body is the same for every resource id. Whether the club is Public decides only whether a non-member receives public branding; members of a private or not-yet-approved club resolve member targets for that club normally. Resolve never grants a role the caller does not hold, never creates a membership, and never returns more than public branding to a non-member. Any role field the client sends, including `currentRole` and `currentOrganizationId`, is ignored for access. The role is always read from the caller's stored memberships and parent family access.
- A6. Unauthenticated calls to the two `/v1/me/...` routes return 401 `unauthenticated`. A signed-in caller with no profile gets 409 `profile_required` on those two routes. Branding stays open without a profile.
- A7. pgTAP proves, with at least two clubs, that workspaces and membership reads return no other tenant's rows. A guardian in club A gets no club B `parent` role. `parent` disappears when the registration ends, and when the guardianship ends. Two children in one club still give one `parent` role on that organization. New tables and columns join the persona × table matrix. Public branding and the workspaces read are only through column-limited definer functions.
- A8. The admin Public listing caption changes in the same build as the branding endpoint to: "Anyone with your link can see your club's name, logo and colours." Exposure starts when the endpoint ships.
- A9. After approval: tests first by a separate agent, then the build, a security review, and one full `scripts/verify`.

## Out of scope

- Phone or web screens, `parseIncomingUrl`, role tab shells, the role switcher, Permission-Denied, and `Toast.tsx` (brief 135).
- Changing how the app handles `/r` or implementing `/join/:slug#c=<code>` on the phone (brief 135).
- Uploading a logo, an admin branding editor, writing colours from the app, and computing derived themes.
- Multi-club switching UI, league workspaces, and listing League Admin in a switcher.
- Changing `GET /v1/me`, find-a-club search, or registration-link lookup.
- Shared pagination, Family Profile routes, and notification endpoints.
- API CORS for a browser origin.
- Editing `docs/rules.md` or any ADR except **0028** as amended on this branch. Applying anything to a hosted database.

## What changes

This branch adds this brief and the ADR 0028 amendment in `docs/adr/0028-public-club-listings.md`.

The later implementation, after approval:

- **Data:** reuse `app.organization.slug` and `app.org_branding` from spec **136** (no second copy). Branding columns are spec **136**'s: `logo_path`, `logo_dark_path`, `mark_path`, `mark_dark_path`, `brand_primary_hex`, `brand_secondary_hex`, `theme_mode_default`, `version`, `updated_at`. Slugs are owned here: backfill every existing club with a derived unique slug and one audit entry per changed row (this reverses spec **136**'s "no backfill in BE-1"); set a slug when a club is created in `app.start_club`, `ops.create_org`, and `app.add_league_club`; block changes to a slug once set (database constraint or trigger—renaming is a later admin feature), with a pgTAP test; use spec **136**'s slug format check `slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'`. If a derived slug is empty after normalization or collides with a reserved value, assign a generated unique slug (for example appending the organization id) until it passes the check. Once a slug has been set and a join link has been shared, it must not change. No logo rows are required for launch; `logoUrl` in the API stays null until a storage brief resolves `logo_path`. Catalog column pins and the persona × table matrix are updated in the same change. The no-sign-in branding read is allowed by the ADR 0028 amendment on this branch.
- **API:** the three routes below, contracts in `packages/contracts`, query helpers, and an areas.ts map line for each new source file. `GET /v1/me` is unchanged. Resolve returns 403 `forbidden` when the caller is in the club and lacks the role. This build lands after spec **137** and reuses `forbidden` (403) from `packages/contracts` and `app.my_workspaces()`. The message is the fixed string brief 135 names for Permission-Denied: `You don't have access to this page.` Keep `not_admin` and `not_managing`.
- **Screens:** the admin Public listing caption (A8) only; phone join stays in brief 135.
- **Links:** canonical join path `/join/:slug#c=<code>` (brief 135 implements it on the phone). The fragment carries the sign-up code as `c`, as `/r#c=<code>` does today, and the code does the joining for every club. Existing `/r` links keep working. Family search is unchanged. This API brief does not implement the path or change `/r`.

## Build order

Implement **after** spec **136** / #40, spec **137** / #41, and this brief, then brief **135** / #67, with #66 for design tokens (#66 builds on #62). None of `app.my_workspaces()`, `forbidden`, the slug column, or `app.org_branding` is on `main` until those land in order.

## Join path

Canonical join path: `/join/:slug#c=<code>`. The sign-up code rides in the fragment as `c`, as `/r#c=<code>` does today, and the code does the joining for every club. Branding from this brief applies only when the club is approved and Public; private, unapproved and unknown slugs share one identical branding 404 (slugs can be guessed from club names). Existing `/r` links keep working. Family search is unchanged. Once a join link has been shared, the club slug must not change. This API brief does not implement the path or change `/r`.

## Ticket mapping

`docs/` on this branch and on `main` has no `BE-2`, `BE-16` or `BE-25` line. In `specs/` on `main`, the only related ticket lines are spec **136** (BE-1), spec **138** (BE-31 foundation; related to BE-16 for rule 29), and spec **139** (BE-34). Spec **137** is BE-3's brief (card #37) and does not print the ticket id. Brief 135 on `135-sign-in-roles` lists BE-2 and BE-25 as briefs still to be named.

| Ticket | What the ticket covers | Named brief or spec | What 168 covers | No brief yet |
| --- | --- | --- | --- | --- |
| BE-2 | Derived branding and the public join-link endpoint | Spec **136** (BE-1) stores slug and `app.org_branding` and leaves public branding, derived themes, admin branding edits and logo upload to a later branding ticket. Spec **137** returns stored branding on workspaces with `derived` null. | The public branding read `GET /v1/public/orgs/:slug/branding`, and public branding on a `join` resolve. | Derived themes (`app.org_branding_derived`), admin branding PATCH, and logo upload. |
| BE-16 | Shared pagination, permission errors, family profiles, notifications | Spec **138** relates BE-16 to family-profile rule 29 and does not build Family Profile, pagination or notification endpoints. Spec **137** adds the `forbidden` code for same-tenant denials. | Resolve's permission errors only: 403 `forbidden` when the caller is in the club and lacks the role; 404 `not_found` for a non-member or an unknown club or target. | Shared pagination, Family Profile routes, and notification endpoints. |
| BE-25 | Deep-link resolution when the active org or role differs | Spec **137** defers deep-link resolve. Brief 135 consumes the resolve endpoint and leaves the brief to be named. | `POST /v1/me/deep-links/resolve`, including ignoring client role fields and reading the role from stored memberships. | Phone switch, toast and Permission-Denied stay in brief 135. No other BE-25 brief exists. |

`GET /v1/me/workspaces` is defined only in spec **137**. This implementation returns that body and calls `app.my_workspaces()`; it does not define a second workspaces shape.

## Interfaces

Error envelope is today's `{ "error": { "code", "message", "fields"? } }`. Codes below already exist in `packages/contracts/src/errors.ts`, except `forbidden`, which spec 137 adds and this brief reuses. Messages stay the fixed strings in `apps/api/src/db/errors.ts`.

| Route | Auth | Success | Errors |
| --- | --- | --- | --- |
| `GET /v1/public/orgs/:slug/branding` | none | 200 `PublicOrgBranding` | 404 `not_found`; 429 `rate_limited` |
| `GET /v1/me/workspaces` | required | 200 body per spec **137** | 401 `unauthenticated`; 409 `profile_required`; 429 `rate_limited` |
| `POST /v1/me/deep-links/resolve` | required | 200 `DeepLinkResolveResponse` | 400 `bad_request`; 401 `unauthenticated`; 403 `forbidden`; 404 `not_found`; 409 `profile_required`; 422 `validation_failed`; 429 `rate_limited` |

`GET /v1/me/workspaces` returns the JSON body defined in spec **137** (top-level keys, organization objects, `branding`, `roles`, badge counts, and the rest). This brief does not redefine that shape. Parent family access appears as `parent` in `organizations[].roles` when the caller has an active guardianship and an active registration in that club; it is derived on read and writes no stored row.

### Deep-link resolve contract

Brief 135 and spec **168** use the same request and response. The API does not return a `toast` field.

`POST /v1/me/deep-links/resolve`

`DeepLinkResolveRequest`: `{ targetType, slug?, organizationId?, resourceId?, currentOrganizationId?, currentRole? }`. Allowed `targetType` values: `join`, `home`, `event`, `chat`, `team`, `registration`. `join` requires `slug`. Other types require `organizationId` or `slug`. `event`, `chat`, `team` and `registration` require `resourceId`. Unknown `targetType` is 422, field `targetType`. `currentRole`, `currentOrganizationId`, and any other role field are ignored for access.

`DeepLinkResolveResponse` is one of:

- `{ kind: "public", branding: PublicOrgBranding }` — only for `targetType: "join"` when the caller is not a member and the club is approved and Public.
- `{ kind: "member", organizationId, teamId: uuid | null, activeRole, needsRoleSwitch, targetType }` — when the caller is in that club and holds a role that can open the target. `activeRole` is a role the caller holds, read from stored memberships or from parent family access. `needsRoleSwitch` is decided from that held access and the role the target needs. A member resolving `join` for their own club gets `kind: "member"` pointed at home, not public branding.

`PublicOrgBranding`: `{ slug, name, logoUrl: string | null, colors: { primary: string | null, accent: string | null } }`. Hex colours when set. No other key. `colors.accent` is the club secondary colour. `logoUrl` stays null until a storage brief resolves `logo_path`.

Whether the club is approved and Public decides only whether a **non-member** receives public branding on `join` or from the branding route. A member of a private or not-yet-approved club resolves member targets for that club normally; a club that is not Public does not force 404 for every target for members.

The role check runs before resource lookup. A member in the club who does not hold the role the target needs gets 403 `forbidden` for every `resourceId`, real or unknown.

A `resourceId` that belongs to another club, sent together with the caller's own `organizationId` or slug, returns 404 `not_found`, the same as a missing resource.

A non-member calling resolve for `join` on an approved Public club learns the same public branding as `GET /v1/public/orgs/:slug/branding`, and nothing more. A non-member calling resolve for any other target gets 404. A caller in the club without the needed role gets 403. Resolve does not create a membership.

A caller is in the club when they hold an active `app.membership` there, or parent family access: an active guardianship and an active registration in that club, the same parent access spec 137 lists on workspaces.

### Mount, rate limit, cache

`/v1/public/orgs/:slug/branding` is mounted on `/v1` outside `auth`, the default adult rate limit, the profile gate, and the blanket `/v1` `no-store` hook. It uses the same client-address rule as unauthenticated 401 counting (`pickClientAddress`, `TRUST_PROXY_HOPS`). New rules `PUBLIC_BRANDING_RULES`: 30 requests per minute and 300 per day per address, matching `CLUB_SEARCH_RULES`. Over the limit: 429 `rate_limited` and `Retry-After`.

Branding 200: `Cache-Control: public, max-age=60`. Branding 404 and 429: `Cache-Control: no-store`. A club switched off Public stops being Public in the database at once; a cached 200 may last up to 60 seconds.

`GET /v1/me/workspaces` and `POST /v1/me/deep-links/resolve` stay on the authenticated `/v1` stack: auth, default 120 requests per minute per adult, profile gate, `Cache-Control: no-store`.

Logs keep the existing allowlist: request id, method, route pattern, status, duration, adult id, error code. Slug, body and branding values are not logged.

## Plan

**Approach.** Reuse `slug` and `app.org_branding` from spec **136**; own slug backfill, create-time slug assignment, and immutability here. Read branding through one definer function that returns a row only when the club is approved and `app.org_listing.is_public`, per the ADR 0028 amendment on this branch, mapping `brand_primary_hex` / `brand_secondary_hex` to `colors.primary` / `colors.accent`. `GET /v1/me/workspaces` calls `app.my_workspaces()` from spec **137** and returns its JSON body. Resolve runs as the caller, checks club access from stored memberships and parent family access, runs the role check before resource lookup, and for non-member `join` on a Public club reuses the branding function. Chosen not to build: phone screens (except the admin caption), logo upload, derived themes, widening `organization_select`, returning listing or season fields on the branding route, CORS, pagination, Family Profile routes, and notifications.

**Public branding read.** `app.public_org_branding(p_slug text)` is `STABLE SECURITY DEFINER`, `search_path = ''`, granted to `api_service` for the unauthenticated route. It does not call `app.require_reader()`. It returns no row when the slug is missing, the club is not approved, or the listing is missing or not public. The API maps no row to 404 `not_found`. `anon` has no table grant.

**Workspaces read.** `GET /v1/me/workspaces` runs `asCaller` and returns the JSON from `app.my_workspaces()` in spec **137**. Parent family access is included there as `parent` in `organizations[].roles` when the caller has an active guardianship and an active registration in that club. The read writes no membership, guardianship or registration row and returns no child data. A second club in the fixture must not appear. League memberships stay omitted per spec **137**.

**Resolve.** Order of refusals: auth, profile, rate limit, JSON, schema (including unknown `targetType`), then membership and role, then resource lookup. Client role fields are ignored. A member without the needed role gets 403 before any resource id is checked. Whether the club is Public affects only non-member branding on `join` and the branding route; members of a private or not-yet-approved club resolve member targets normally. A member's `join` for their own club returns `kind: "member"` at home. Non-member on a member target, unknown club, missing resource, or a `resourceId` in another club becomes 404 `not_found`. Every 404 body is the same. Every 403 body is the same.

**Parent workspaces.** A guardian is not an `app.membership` row. Spec **137** lists `parent` in `organizations[].roles` when the caller has an active guardianship and an active registration in that club; that role is derived on read and is not stored. A coach who is also a guardian of a registered child in that club has both the stored coach membership roles and `parent` on that organization. Resolve uses the same parent-family rule, so a parent who lacks the target role gets 403 rather than 404.

### Rules kept

- **I.** Two clubs in fixtures. Branding, workspaces and resolve never return another club's member rows. A guardian in club A gets no club B `parent` role. A non-member on a member target is 404. A member without the role is 403. New table `app.org_branding` has RLS on and joins the matrix. No implicit cross-org grant. Access comes from stored memberships and parent family access, not from a role field in the request.
- **II.** Branding and public resolve carry no personal field. Workspaces follow spec **137** and carry only the caller's own organization and role data. No child data. Logs omit slug, body and names. 403 and 404 bodies carry no child, team or club data.
- **IV.** This brief adds reads. A migration that backfills slugs writes one audit entry per changed club if the unaudited-change guard requires it; application roles still cannot edit audit rows.
- **XI / XIII.** This brief changes only the admin Public listing caption (A8), per `docs/design.md`. Phone join screens stay in brief 135.

### Tests first

A separate agent writes these before any route, query or migration. Two clubs, two adults. Tests assert behaviour and status, not wording.

1. **pgTAP branding and slugs.** `app.public_org_branding` returns name, slug, logo and colours for an approved Public club. Not Public, unapproved, unknown and malformed slugs return no row. The function returns no member count and no other club's row. `authenticated` and `anon` cannot select `app.org_branding`. Slug backfill leaves one slug per existing club with audit entries. `app.start_club`, `ops.create_org`, and `app.add_league_club` set a slug on create. An UPDATE that changes a non-null slug is refused (pgTAP). Spec **136**'s slug format check holds on every stored slug. Matrix and catalog guards include `app.org_branding` and `slug`.
2. **pgTAP workspaces / RLS.** Adult A in club A reads A's active memberships only. Adult B in club B reads none of A's rows. An ended membership is hidden. Selecting `app.membership` as A still cannot read B's rows. Two clubs in the fixture. Parent cases: (a) a guardian in club A gets no club B `parent` role; (b) `parent` disappears when the registration ends, and when the guardianship ends; (c) two children in one club still give one `parent` role on that organization. `app.my_workspaces()` returns no child id or child name, and writes no row. A caller who is a coach and a guardian in the same club gets both membership roles and `parent` on that organization.
3. **API branding.** No `Authorization` header: 200 for an approved Public slug. Unknown, non-Public, unapproved and malformed slug: 404 `not_found`, same error body. Body keys are only `slug`, `name`, `logoUrl`, `colors`. 429 after the branding limit, with `Retry-After`. 200 has `Cache-Control: public, max-age=60`; 404 has `no-store`.
4. **API workspaces.** 200 matches spec **137**'s body shape. Club B is absent. A guardian sees `parent` in `roles` on each club with parent family access. Two children in one club still give one `parent` role on that organization. A coach who is also a guardian has stored membership roles plus `parent` on that organization. The body has no child field. `organizations: []` when the caller has no membership and no parent family access. 401 without a token. 409 `profile_required` without a profile. 429 on the default adult limit. `Cache-Control: no-store`.
5. **API resolve.** 200 `kind: "public"` for `join` when the caller is not a member and the club is Public. 200 `kind: "member"` when the caller holds a fitting role, including a member's `join` at home. A member of a private club resolves `home` normally (not 404 for every target). Non-member on `home` / `event` / `chat` / `team` / `registration`: 404 `not_found`. Unknown or missing club or target: 404 `not_found`. Caller in the club without the needed role: 403 `forbidden` for every resource id, real or unknown. A `resourceId` in another club with the caller's own `organizationId`: 404 `not_found`. 403 bodies are identical across resource ids. 404 bodies are identical across resource ids. A request that sends a role the caller does not hold does not change access. Unknown `targetType`: 422 `validation_failed`. Malformed JSON: 400 `bad_request`. Missing `slug` on `join`: 422. 401 without a token. 409 without a profile. Body of 403 and 404 has no club name, role, child or team. Resolve writes no membership row. `forbidden` is in the contracts table at 403.

### Security review

The implementation review checks: branding is unauthenticated, rate limited, and returns only the four public fields per ADR 0028; non-Public, unapproved, unknown and malformed slugs share one 404; branding is not read by widening `organization_select`; workspaces use `app.my_workspaces()` and cannot return another adult's or another club's memberships; a guardian in club A gets no club B `parent` role; `parent` is derived on read, writes no row, and carries no child data; `parent` disappears when the registration ends and when the guardianship ends; two children in one club give one `parent` role on that organization; stored membership roles in the same club are still returned; resolve gives a non-member nothing beyond public branding on `join` and 404 otherwise; a member without the role gets 403 `forbidden`; client role fields are ignored; 403 bodies match across resource ids and 404 bodies match across resource ids; unknown `targetType` is 422; logs omit slug and bodies; RLS and the persona matrix cover `app.org_branding` and `slug`; two-club fixtures.

### `scripts/verify` plan

- This brief: `scripts/verify --quick`. That is not a full pass.
- After approval: tests first, then the build, `scripts/verify --quick` during the work, the slower API files for auth, clubs and the new routes, a security review, and one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Phone flows stay with brief 135; this brief adds no screen.

**Unverified.** Whether any hosted club already needs a stable slug. Count that on the local seed, not on a hosted database. Logo files and colour values are unset on `main`.

## Follow-ups

- Propose a separate card for API CORS for the web app's origin, an ADR 0035 follow-up. Proposal only. This brief adds no CORS code.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Read `docs/rules.md`, card #68, card #35, brief 135 at `73b0a3d`, briefs 136, 137 and 138 on `main`, briefs 164 and 146, the Hono `/v1` stack, error enum, rate limiter, listings, membership RLS, and link parser.
- [x] Brief written for card #68. No application code, no migration, no tests.
- [x] Aligned resolve status codes, ignored client role fields, and `/r` handling with brief 135. Added ticket mapping and the CORS follow-up proposal.
- [x] Workspaces now return a derived parent entry per club from an active guardianship and an active registration.
- [x] Owner answers (2026-12-29–30): `/join/:slug` confirmed; workspaces use spec 137; resolve contract aligned with brief 135; ADR 0028 amendment on this branch.
- [x] Third review (2026-12-30): `/join/:slug#c=<code>`, 136 branding columns, slug ownership, resolve rules, admin caption, build order.
- [ ] Approval of this brief
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Phone join, switcher and Permission-Denied screens: brief 135.
- Logo upload, branding editor, and derived themes.
- League workspaces.
- Shared pagination, Family Profile routes, and notifications.
- API CORS for the web app's origin.
