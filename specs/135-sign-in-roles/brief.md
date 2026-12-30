# 135 — Sign in, join a club, and switch among held roles

**Lane:** full — sign-in, roles and permissions, join links, messages and consent (rules I, V, VII)

## What and why

A person can sign in, open a club’s join link and see that club’s colours, and switch only among the roles they hold in the current club. Card #35. The owner approved this work on 2026-12-29. The CTO approves this brief before any feature code. The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6). Design Sets 31/32 rev 1.4.1 are the build reference. Screen text this brief cites did not change.

Today sign-in already offers an email code, and Apple or Google when the build can show them. Links cover invite, admin invite, registration (`/r#…`), and magic link. The registration code lives in the fragment, so it never reaches the server, and the link has no club slug. There is no `/join/:slug` route. Account opens from Home’s avatar. `GET /v1/me` does not list roles. The Hono API has none of the three endpoints below. `forbidden` is not in `packages/contracts/src/errors.ts` yet.

## Done when

- A1. Sign-in still offers the email code, and Apple or Google when that build can show them. Create account’s push switch still starts off. SMS and push stay off until the person opts in (`POST /v1/consent`).
- A2. `/join/:slug#c=<code>` is the canonical join link. The sign-up code rides in the fragment as `c`, as `/r#c=<code>` does today, and the code does the joining for every club. The slug is in the path only. The code is the season's sign-up code, so a join link stops working when that season closes, the same as `/r` today. Branding loads only when the club is approved and Public and the slug matches the club the code resolves to; otherwise `GET /v1/public/orgs/:slug/branding` returns 404 or the phone drops branding when the code's club is not the slug's club, and in either case the phone keeps the plain Sideline look and still opens the same sign-up screen with the fragment code. When branding applies, signed-out screens theme from it with tokens 1.5.0 and `buildOrgTheme()`. Existing `/r` links keep working. Family search is unchanged. Once a join link has been shared, the club slug must not change. The user’s Light/Dark choice wins. Club colours are accents only. Logos are PNG at @2x/@3x when a URL is present.
- A3. After sign-in, a Parent lands on Home until a For You brief exists. Other roles land on that role’s first tab. The profile menu lists only roles from `GET /v1/me/workspaces`, for the current club only. Each role shows the stored label from the API, with no special case on the phone. League Admin stays off the pilot switcher.
- A4. Role tab shells: Parent keeps Home, Schedule, Chat, Family. Coach: For You, Schedule, Chat, Game Day, Team. Team Manager: For You, Schedule, Chat, Volunteers, Team. Org Admin: Overview, Registrations, Teams, Comms, More. Screens those tabs do not yet have show a real empty or unavailable state, never TODO.
- A5. A deep link calls `POST /v1/me/deep-links/resolve` before any target data is shown. If the user holds the role, the app switches and shows a toast. Otherwise it shows Permission-Denied and Back to Home. A deep link into a club the caller is not in returns 404. A caller who is in the club but does not hold the role returns 403.
- A6. Permission-Denied uses HTTP 403 `{ "error": { "code": "forbidden", "message": "You don't have access to this page." } }`. `not_managing` and `not_admin` use the same screen. The screen shows no child, team, or club data. The 403 body is the same for every resource id. The 404 body is the same for every resource id.
- A7. A non-member who opens a join link lands on the existing sign-up screen (the same screen `/r` uses), themed when the club is Public and branding returns 200. Public branding never creates or implies membership.

## Out of scope

- Payments, waitlist, division-full, web app, Platform Owner mobile screens, Treasurer.
- Multi-club switching, Organizations section, and badge counts (MOB-17).
- Building the missing For You, Game Day, Volunteers, Comms, and More screens beyond a real empty state.
- Depending on `packages/api-client` (that package is on `144-web-shared`). Mobile keeps `apps/mobile/src/api`.
- Any mock layer. Mobile waits for the real Hono endpoints.

## What changes

- **Data:** none in this mobile brief. Client state is the selected club and role, cleared on switch.
- **API (Hono, spec 168 / #71):** `GET /v1/public/orgs/:slug/branding`, `GET /v1/me/workspaces`, `POST /v1/me/deep-links/resolve`. Spec 137 adds `forbidden` beside `not_managing` and `not_admin`; spec 168 uses it for resolve. Contract rules for the backend ticket:
  - `GET /v1/public/orgs/:slug/branding` returns public fields only (name, logo, colours), with no member counts. An unknown slug returns 404.
  - `GET /v1/me/workspaces` returns only the caller’s own memberships and roles.
  - `POST /v1/me/deep-links/resolve` reveals nothing to a non-member beyond public branding. A deep link into a club the caller isn’t in returns 404. A caller in the club without the role returns 403.
  - The resolve body may include `currentRole` and `currentOrganizationId` from the phone. The server ignores those fields for access and decides only from the caller’s stored memberships.
- **Build order:** spec **136** / #40 → spec **137** / #41 → spec **168** / #71 → brief **135** (this brief), with #66 for design tokens (#66 builds on #62). Spec **138** is related child-data foundation but is not in this phone sequence.
- **Backend mapping (Backend Dev):**
  - BE-2 (derived branding and the public join link): spec 136 stores the slug and branding. Spec 137 returns stored branding with `derived: null`. Spec 168 adds `GET /v1/public/orgs/:slug/branding` and branding on a join resolve. No brief exists yet for derived themes, admin branding edits or logo upload.
  - BE-16 (pagination, permission errors, family profiles, notifications): spec 137 adds `forbidden`. Spec 168 uses it for resolve: 403 for a member without the role, 404 otherwise. No brief exists yet for shared pagination, Family Profile routes or notifications.
  - BE-25 (deep-link resolve): spec 168’s `POST /v1/me/deep-links/resolve`. Client role fields are ignored. The phone’s role switch, toast wording and Permission-Denied stay in 135.
  - `/r` handling in 168 matches 135. The stored `team_manager` label string `Team Manager` is data owned by spec **136** / #40 (BE-1); this brief does not change it.
- **If endpoints slip:** flag it to the Business Manager early.
- **Screens:** join route; profile menu role list on Account; Permission-Denied; role tab shells. Reuse `Screen`, `Text`, `Button`, `Row`, `ListCard`, `EmptyState`, `Sheet`, `TabBar`, `Avatar`.
- **Theme:** one mapper, `orgBrandColorsForTheme`, feeds `buildOrgTheme()`. Signed-out join uses `colors.primary` and `colors.accent` from public branding (spec 168); signed-in screens use `brand_primary_hex` and `brand_secondary_hex` from spec 137 workspaces. Accent is the secondary colour. Both API shapes stay; only the mapper is shared.
- **Shared sign-up link:** Admins share the season link from `RegistrationCard` on `apps/mobile/src/features/seasons/SeasonPage.tsx` (`registration.link` from season detail). That link is built by `buildRegistrationUrl` in `packages/contracts/src/links.ts` (today `{base}r#c=<code>`). This build changes it to `{base}join/<slug>#c=<code>` when the club has a slug. The API assembles `SeasonRegistration.link` in `apps/api/src/db/queries/seasons.ts` using that function and the club's `slug` from `app.organization.slug` (not read from the phone). If `slug` is null, the API keeps `/r#c=<code>` until spec **168** sets a slug on create.
- **Links:** `parseIncomingUrl` handles `/join/:slug` and reads `#c=<code>` from the fragment (same `c` key as `/r`). Opening the link also needs `/join` in the Apple association file (`apps/api/src/links/aasa.ts`), Android intent filters (`apps/mobile/app.config.ts`), and a `/join` route in `apps/api/src/routes/links.ts`. That is a small API change plus a new app build; builds already installed will not open `/join` links. `/r` keeps today’s handling. Existing invite links stay. Family search is unchanged.
- **New, named here:** `Toast.tsx` for the role-switch toast (no toast control exists; `Banner` is inline). Join and Permission-Denied routes.

## Plan

**Approach.** Keep today’s email, Apple, and Google sign-in. Theme the sign-up screen on `/join/:slug#c=<code>` from public branding when the club is Public and the slug matches the code's club; use `orgBrandColorsForTheme` after #66’s tokens. Drive the profile menu and tabs from `GET /v1/me/workspaces` for the current club (`organizations[].slug` from spec **137** is for display and context, not for building the share link on the phone). Resolve deep links before fetch. Not built: payments, web, Owner screens, mock data, `packages/api-client`, multi-club switching.

**Interfaces.** `apps/mobile/src/api/client.ts` gains `publicOrgBranding(slug)`, `myWorkspaces()`, `resolveDeepLink(body)`. Workspaces uses the response body from spec **137** (`app.my_workspaces()`). Switcher keys: `parent`, `coach`, `team_manager`, `org_admin`. If several roles qualify: `coach`, `team_manager`, `parent`, `org_admin`. Permission-Denied: `EmptyState` with Back to Home. No target fetch on 403 or 404. When resolve returns `needsRoleSwitch: true`, the phone switches role and shows a toast; wording stays in this brief, not in the API.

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

**Rules.** I and V: only held roles; a chosen view never grants access; two-club fixtures; a non-member learns no more than public branding. II: no child data on denied or join screens. VI: no minor accounts. VII: SMS and push stay off until opt-in. XI: 44 pt targets, Light and Dark contrast, screen-reader labels. XIII: phone first.

**Tests first** (separate agent; phone behaviour only — API status and body rules are spec **168**’s tests): held-role list only; League Admin hidden; role labels from the API; deep link with and without the role on the phone; resolve before target fetch; Permission-Denied shows no child, team, or club data; join link reads `#c=<code>` from the fragment and opens the sign-up screen; branding 200 themes the sign-up screen when the slug matches the code's club; slug and code from different clubs drop branding and show the plain Sideline look, with sign-up still opening; branding 404 keeps the plain Sideline look and still opens sign-up with the fragment code; closed-season code does not open sign-up (same as `/r`); `/r` still opens the same sign-up screen when the season is open; `orgBrandColorsForTheme` maps public and workspace shapes; the phone sending an incorrect role does not change access; workspaces UI lists only the caller’s roles for the current club; Family search unchanged; consent defaults stay off; Light/Dark from the user’s choice; non-member join creates no membership on the phone.

**Unmeasured.** Phone flows and a real join link: this machine has no simulator.

## Decided

1. Canonical join link is `/join/:slug#c=<code>`. The fragment carries `c`, as `/r#c=<code>` does today, and the code does the joining for every club. Shared links are built by `buildRegistrationUrl` in `packages/contracts/src/links.ts` (via the API in `apps/api/src/db/queries/seasons.ts`) and shared from `RegistrationCard` on the season page. Existing `/r` links keep working. A join link stops working when its season closes. Family search is unchanged. Once a join link has been shared, the club slug must not change.
2. Branding shows only when the club is approved and Public and the slug matches the club the code resolves to. On branding 404, or when slug and code disagree, the phone keeps the plain Sideline look and still opens the existing sign-up screen with the fragment code. Public branding never creates or implies membership.
3. The role switch covers the current club only. Multi-club switching stays in MOB-17.
4. Parents land on Home until a For You brief exists. UX can change this.
5. Role labels on screen match the stored label from the API; the key for Team Manager stays `team_manager`. The label string change to `Team Manager` is in spec **136** / #40.
6. No mock layer. Mobile waits for the real endpoints.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief only. No app code. This is a new file on main: `specs/135-sign-in-roles/brief.md` is not on `main`. This branch adds that brief for card #35.
- [x] Open questions replaced with product-owner decisions, 2026-12-29.
- [x] Review pass: `/r` handling, resolve-body ignore rule, 404/403 bodies, named dependencies.
- [x] Backend mapping: BE-2, BE-16 and BE-25 named against spec 168.
- [x] Owner answers (2026-12-29): `/join/:slug` confirmed; resolve contract aligned with spec 168; `team_manager` label depends on spec 136.
- [x] Third review (2026-12-30): join path, link plumbing, colour mapper, sign-up screen named, phone-only tests, build order, resolve rules shared with 168.
- [x] Fourth review (2026-12-30): shared link via `buildRegistrationUrl` and `RegistrationCard`, `#c=<code>` fragment, slug/code mismatch drops branding, season-close rule, resolve block matches spec 168.

### Changed after approval

### Deferred

- Code waits for the CTO’s approval and for the dependencies listed above.
- Derived themes, admin branding edits, logo upload, shared pagination, Family Profile routes and notifications have no brief yet.
- Phone flows were not run.
