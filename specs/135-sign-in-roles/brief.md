# 135 — Sign in, join a club, and switch among held roles

**Lane:** full — sign-in, roles and permissions, join links, messages and consent (rules I, V, VII)

## What and why

A person can sign in, open a club’s join link and see that club’s colours, and switch only among the roles they hold in the current club. Card #35. The owner approved this work on 2026-12-29. The CTO approves this brief before any feature code. The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6). Design Sets 31/32 rev 1.4.1 are the build reference. Screen text this brief cites did not change.

Today sign-in already offers an email code, and Apple or Google when the build can show them. Links cover invite, admin invite, registration (`/r#…`), and magic link. The registration code lives in the fragment, so it never reaches the server, and the link has no club slug. There is no `/join/:slug` route. Account opens from Home’s avatar. `GET /v1/me` does not list roles. The Hono API has none of the three endpoints below. `forbidden` is not in `packages/contracts/src/errors.ts` yet.

## Done when

- A1. Sign-in still offers the email code, and Apple or Google when that build can show them. Create account’s push switch still starts off. SMS and push stay off until the person opts in (`POST /v1/consent`).
- A2. `/join/:slug` is the canonical join link. It loads public branding and themes the signed-out screens with tokens 1.5.0 and `buildOrgTheme()`. Existing `/r` links keep working: the app still reads the code from the fragment and lands on the same sign-up screen as today. Family search is unchanged. Once a join link has been shared, the club slug must not change. The user’s Light/Dark choice wins. Club colours are accents only. Logos are PNG at @2x/@3x.
- A3. After sign-in, a Parent lands on Home until a For You brief exists. Other roles land on that role’s first tab. The profile menu lists only roles from `GET /v1/me/workspaces`, for the current club only. Each role shows the stored label from the API, with no special case on the phone. League Admin stays off the pilot switcher.
- A4. Role tab shells: Parent keeps Home, Schedule, Chat, Family. Coach: For You, Schedule, Chat, Game Day, Team. Team Manager: For You, Schedule, Chat, Volunteers, Team. Org Admin: Overview, Registrations, Teams, Comms, More. Screens those tabs do not yet have show a real empty or unavailable state, never TODO.
- A5. A deep link calls `POST /v1/me/deep-links/resolve` before any target data is shown. If the user holds the role, the app switches and shows a toast. Otherwise it shows Permission-Denied and Back to Home. A deep link into a club the caller is not in returns 404. A caller who is in the club but does not hold the role returns 403.
- A6. Permission-Denied uses HTTP 403 `{ "error": { "code": "forbidden", "message": "You don't have access to this page." } }`. `not_managing` and `not_admin` use the same screen. The screen shows no child, team, or club data. The 403 body is the same for every resource id. The 404 body is the same for every resource id.
- A7. A non-member who opens a join link sees the club’s public page or sign-up. Public branding never creates or implies membership.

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
- **Dependencies, in order:**
  1. brief 136 / #40 (org foundation, BE-1)
  2. brief 137 / #41 (clubs and roles, BE-3)
  3. brief 138 / #42 (child-data access, BE-31 foundation, related to BE-16)
  4. #71 (spec 168, branch `168-member-club-landing`) for the branding, workspaces and deep-link endpoints
  5. #66 for tokens, which in turn builds on #62
- **Backend mapping (Backend Dev):**
  - BE-2 (derived branding and the public join link): spec 136 stores the slug and branding. Spec 137 returns stored branding with `derived: null`. Spec 168 adds `GET /v1/public/orgs/:slug/branding` and branding on a join resolve. No brief exists yet for derived themes, admin branding edits or logo upload.
  - BE-16 (pagination, permission errors, family profiles, notifications): spec 137 adds `forbidden`. Spec 168 uses it for resolve: 403 for a member without the role, 404 otherwise. No brief exists yet for shared pagination, Family Profile routes or notifications.
  - BE-25 (deep-link resolve): spec 168’s `POST /v1/me/deep-links/resolve`. Client role fields are ignored. The phone’s role switch, toast wording and Permission-Denied stay in 135.
  - `/r` handling in 168 matches 135. The stored `team_manager` label string `Team Manager` is data owned by spec **136** / #40 (BE-1); this brief does not change it.
- **If endpoints slip:** flag it to the Business Manager early.
- **Screens:** join route; profile menu role list on Account; Permission-Denied; role tab shells. Reuse `Screen`, `Text`, `Button`, `Row`, `ListCard`, `EmptyState`, `Sheet`, `TabBar`, `Avatar`.
- **Links:** `parseIncomingUrl` gains `/join/:slug`. `/r` keeps today’s handling: the app reads the code from the fragment and lands on the same sign-up screen. Existing invite links stay. Family search is unchanged.
- **New, named here:** `Toast.tsx` for the role-switch toast (no toast control exists; `Banner` is inline). Join and Permission-Denied routes.

## Plan

**Approach.** Keep today’s email, Apple, and Google sign-in. Theme `/join/:slug` from public branding after #34’s tokens. Drive the profile menu and tabs from `GET /v1/me/workspaces` for the current club. Resolve deep links before fetch. Not built: payments, web, Owner screens, mock data, `packages/api-client`, multi-club switching.

**Interfaces.** `apps/mobile/src/api/client.ts` gains `publicOrgBranding(slug)`, `myWorkspaces()`, `resolveDeepLink(body)`. Workspaces uses the response body from spec **137** (`app.my_workspaces()`). Switcher keys: `parent`, `coach`, `team_manager`, `org_admin`. If several roles qualify: `coach`, `team_manager`, `parent`, `org_admin`. Permission-Denied: `EmptyState` with Back to Home. No target fetch on 403 or 404. When resolve returns `needsRoleSwitch: true`, the phone switches role and shows a toast; wording stays in this brief, not in the API.

### Deep-link resolve contract

Brief 135 and spec **168** use the same request and response. The API does not return a `toast` field.

`POST /v1/me/deep-links/resolve`

`DeepLinkResolveRequest`: `{ targetType, slug?, organizationId?, resourceId?, currentOrganizationId?, currentRole? }`. Allowed `targetType` values: `join`, `home`, `event`, `chat`, `team`, `registration`. `join` requires `slug`. Other types require `organizationId` or `slug`. `event`, `chat`, `team` and `registration` require `resourceId`. Unknown `targetType` is 422, field `targetType`. `currentRole`, `currentOrganizationId`, and any other role field are ignored for access.

`DeepLinkResolveResponse` is one of:

- `{ kind: "public", branding: PublicOrgBranding }` — only for `targetType: "join"` when the club is published and approved.
- `{ kind: "member", organizationId, teamId: uuid | null, activeRole, needsRoleSwitch, targetType }` — only when the caller is in that club and holds a role that can open the target. `activeRole` is a role the caller holds, read from stored memberships or from parent family access. `needsRoleSwitch` is decided from that held access and the role the target needs.

`PublicOrgBranding`: `{ slug, name, logoUrl: string | null, colors: { primary: string | null, accent: string | null } }`. Hex colours when set. No other key.

A non-member calling resolve for `join` learns the same public branding as `GET /v1/public/orgs/:slug/branding`, and nothing more. A non-member calling resolve for any other target gets 404. A caller in the club without the needed role gets 403. Resolve does not create a membership.

A caller is in the club when they hold an active `app.membership` there, or parent family access: an active guardianship and an active registration in that club, the same parent access spec 137 lists on workspaces.

**Rules.** I and V: only held roles; a chosen view never grants access; two-club fixtures; a non-member learns no more than public branding. II: no child data on denied or join screens. VI: no minor accounts. VII: SMS and push stay off until opt-in. XI: 44 pt targets, Light and Dark contrast, screen-reader labels. XIII: phone first.

**Tests first** (separate agent): held-role list only; League Admin hidden; Team Manager label; deep link with and without the role; resolve before target fetch; 403 shows no child, team, or club data; unknown slug 404; branding has no member counts; workspaces omit other people’s memberships; deep link into a club the caller isn’t in returns 404; in the club without the role returns 403; 403 bodies are identical across resource ids; 404 bodies are identical across resource ids; the phone sending an incorrect role does not change access; `/r` still opens the same sign-up screen; Family search unchanged; consent defaults stay off; Light/Dark from the user’s choice; non-member join creates no membership.

**Unmeasured.** Phone flows and a real join link: this machine has no simulator.

## Decided (BM decision, 2026-12-29)

4. `/join/:slug` is the canonical join link. Existing `/r` links keep working: the app still handles `/r` as it does now and lands on the same sign-up screen. Family search is unchanged. Once a join link has been shared, the club slug must not change.
5. A non-member who opens a join link sees the club’s public page or sign-up. Public branding never creates or implies membership.
6. The role switch covers the current club only. Multi-club switching stays in MOB-17.
7. Parents land on Home until a For You brief exists. UX can change this.
8. Role labels on screen match the stored label from the API; the key for Team Manager stays `team_manager`. The label string change to `Team Manager` is in spec **136** / #40.
9. No mock layer. Mobile waits for the real endpoints.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief only. No app code. This is a new file on main: `specs/135-sign-in-roles/brief.md` is not on `main`. This branch adds that brief for card #35.
- [x] Open questions replaced with BM decisions, 2026-12-29. Remaining CTO items listed above.
- [x] Review pass: `/r` handling, resolve-body ignore rule, 404/403 bodies, named dependencies.
- [x] Backend mapping: BE-2, BE-16 and BE-25 named against spec 168.
- [x] Owner answers (2026-12-29): `/join/:slug` confirmed; resolve contract aligned with spec 168; `team_manager` label depends on spec 136.

### Changed after approval

### Deferred

- Code waits for the CTO’s approval and for the dependencies listed above.
- Derived themes, admin branding edits, logo upload, shared pagination, Family Profile routes and notifications have no brief yet.
- Phone flows were not run.
