# 135 — Sign in, join a club, and switch among held roles

**Lane:** full — sign-in, roles and permissions, join links, messages and consent (rules I, V, VII)

## What and why

A person can sign in, open a club’s join link and see that club’s colours, and switch only among the roles they hold. Card #35. Jason approved this work on 2026-12-29. Juder approves this brief before any feature code. The private board could not be reached, so `scripts/board start` was skipped (`docs/board.md` step 6).

Today sign-in already offers an email code, and Apple or Google when the build can show them (`(auth)/sign-in.tsx`, `src/auth/providers.ts`). Incoming links cover invite, admin invite, registration, and magic link (`packages/contracts/src/links.ts`). There is no `/join/:slug` route. Tabs are Home, Schedule, Chat, Family, and Teams for a coach; admin mode is a separate bar (`(tabs)/_layout.tsx`). Account opens from Home’s avatar. `GET /v1/me` does not list roles. The Hono API has no `GET /v1/public/orgs/:slug/branding`, `GET /v1/me/workspaces`, or `POST /v1/me/deep-links/resolve`. Error codes include `not_managing` and `not_admin`; `forbidden` is not in `packages/contracts/src/errors.ts` yet.

## Done when

- A1. Sign-in still offers the email code, and Apple or Google when that build can show them. Create account’s push switch still starts off. SMS and push stay off until the person opts in (`POST /v1/consent`).
- A2. `/join/:slug` loads public branding and themes the signed-out screens with tokens 1.5.0 and `buildOrgTheme()`. The user’s Light/Dark choice wins. Club colours are accents only. Logos are PNG at @2x/@3x.
- A3. After sign-in or a role switch, the person lands on that role’s first tab. The profile menu lists only roles from `GET /v1/me/workspaces`. The role key `team_manager` is shown as **Team Manager**. League Admin stays off the pilot switcher.
- A4. Role tab shells: Parent keeps Home, Schedule, Chat, Family. Coach: For You, Schedule, Chat, Game Day, Team. Team Manager: For You, Schedule, Chat, Volunteers, Team. Org Admin: Overview, Registrations, Teams, Comms, More. Screens those tabs do not yet have show a real empty or unavailable state, never TODO.
- A5. A deep link calls `POST /v1/me/deep-links/resolve` before any target data is shown. If the user holds the role, the app switches and shows a toast. Otherwise it shows Permission-Denied and Back to Home.
- A6. Permission-Denied uses HTTP 403 `{ "error": { "code": "forbidden", "message": "You don't have access to this page." } }`. `not_managing` and `not_admin` use the same screen. The screen shows no child, team, or club data.

## Out of scope

- Payments, waitlist, division-full, web app, Platform Owner mobile screens, Treasurer.
- Multi-club Organizations section and badge counts (MOB-17).
- Building the missing For You, Game Day, Volunteers, Comms, and More screens beyond a real empty state.
- Depending on `packages/api-client` (that package is on `144-web-shared`). Mobile keeps `apps/mobile/src/api`.
- Shipping mock payloads as final logic.

## What changes

- **Data:** none in this mobile brief. Client state is the selected club and role, cleared on switch.
- **API (Hono, when BE-2, BE-3, BE-16 and BE-25 land):** `GET /v1/public/orgs/:slug/branding`, `GET /v1/me/workspaces`, `POST /v1/me/deep-links/resolve`. Add `forbidden` beside `not_managing` and `not_admin`.
- **Screens:** join route; profile menu role list on Account; Permission-Denied; role tab shells. Reuse `Screen`, `Text`, `Button`, `Row`, `ListCard`, `EmptyState`, `Sheet`, `TabBar`, `Avatar`.
- **Links:** `parseIncomingUrl` gains `/join/:slug`. Existing invite and registration links stay.
- **New, named here:** `Toast.tsx` for the role-switch toast (no toast control exists; `Banner` is inline). Join and Permission-Denied routes.

## Open questions

1. Confirm the join path is `/join/:slug`. Today’s club links are `/r` (sign-up) and search under Family.
2. After a join link, if the person is not a member, recommend opening that club’s existing public page or sign-up. The public branding payload creates no membership.
3. Recommend this brief switches roles in the current club only. Multi-club switching stays MOB-17.
4. Tickets land every role on For You. Parent’s first tab today is Home. Recommend Home for Parent until a For You brief.
5. Stored role labels today read “Team manager”. Recommend every screen in this brief shows “Team Manager”, and the owner decides whether the stored label changes.
6. Mobile code waits until the three endpoints exist on the Hono API. Recommend no mock layer in the shipped app.

## Plan

**Approach.** Keep today’s email, Apple, and Google sign-in. Theme `/join/:slug` from public branding after #34’s tokens. Drive the profile menu and tabs from `GET /v1/me/workspaces`. Resolve deep links before fetch. Not built: payments, web, Owner screens, mock shipping data, `packages/api-client`.

**Interfaces.**
- `apps/mobile/src/api/client.ts` gains `publicOrgBranding(slug)`, `myWorkspaces()`, `resolveDeepLink(body)`.
- Contracts match API sections 2 and 4: branding payload as `example-workspace-branding.json`; workspaces list only held roles; resolve body `{ organizationId, screenId, resourceId, currentOrganizationId, currentRole }`; success `{ organizationId, teamId, activeRole, needsRoleSwitch, toast }`.
- Role keys in the switcher: `parent`, `coach`, `team_manager`, `org_admin`. Display **Team Manager** for `team_manager`.
- Deep-link role order when several qualify: `coach`, `team_manager`, `parent`, `org_admin`.
- Permission-Denied: `EmptyState` with Back to Home. No target fetch on 403.

**Rules.** I and V: the switcher lists only held roles; a chosen view never grants access; two-club fixtures in access tests. II: denied and join screens show no child data. VI: no minor accounts. VII: SMS and push stay off until opt-in; this brief adds no consent default-on. XI: 44 pt targets, Light and Dark contrast, screen-reader labels. XIII: phone first.

**Tests first** (separate agent): held-role list only; League Admin hidden; Team Manager label; deep link with and without the role; resolve runs before target fetch; 403 body shows no child, team, or club data; consent defaults stay off; join branding applies Light/Dark from the user’s choice.

**Unmeasured.** Phone flows and a real join link: this machine has no simulator.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief only. No app code. Existing `135-sign-in-roles` brief rewritten to current main and the product rules for card #35.

### Changed after approval

### Deferred

- Code waits for Juder’s approval and for BE-2, BE-3, BE-16 and BE-25.
- Phone flows were not run.
