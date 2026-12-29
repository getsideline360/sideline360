# 134 — RLS helpers, workspaces list, and League Admin off for the pilot

**Lane:** full — who can read or change whose data (row-level security, `authz` functions, roles); children's personal data reachable through those roles; a migration that changes authorization behaviour (`docs/rules.md` risky areas).

**Approval:** brief only. The owner (Juder Stidham) must approve this brief before any application code, migration or test is written. This pull request contains only this file.

**Depends on:** spec **133** (BE-1, parallel pull request): `app.organization.slug`, `app.org_branding`, `app.org_branding_derived`, `app.platform_staff`, `team_manager` seed, and the `public` default-privilege revoke. This brief is readable on its own; 133 is not merged on `main` as of writing.

**Ticket:** BE-3. Pilot plan window Jan 3–4, 2027. Staging drift audit (Dec 28, 2026): rule 30 is not present live or in the repo; `authz.my_league_ids_with` and `authz.my_league_ids_holding` still grant League Admin.

## Principles this change touches

Confirmed from `docs/rules.md` v2.1.0:

- **I. Tenant Isolation** — every organization table stays behind RLS that calls shared `authz` helpers; league membership never implies club data; persona × table tests use at least two organizations.
- **II. Data Minimization and the Sensitivity Split** — the workspaces list returns only the caller's own orgs, roles, branding and badge counts; no child medical fields, documents or other families' data; nothing personal in logs.
- **IV. Append-Only Audit** — this ticket writes no new audit actions. Role rows stay in place. Application roles still cannot update or delete `audit.entry`.
- **XII. Background Checks Stored as Status Only** — this ticket stores no background-check report. League Admin shutdown must not open a path to another club's compliance rows. Coach clearance itself stays on BE-32.

## What and why

A signed-in person can belong to more than one club and hold more than one role. The phone and web role switchers need one list of the clubs and roles that person actually holds, with badge counts. Today `GET /v1/me` only returns counts, and League Admin still works in the database and on `/v1/admin/leagues*`. Jason decided on Dec 28, 2026 at 10:47 PM CT that League Admin stays off until after the pilot. The server and the database must both deny every League Admin request. Organization comes from the path or the resource. The API reads neither `X-Org-Id` nor `X-Active-Role`.

## Goal

- Add the BE-3 `authz` helpers, hardened like the existing ones.
- Ship `GET /v1/me/workspaces` with the contract keys below, including badge counts.
- Enforce access rule 30 in RLS and in the API: League Admin gets no rows, no writes, and no workspace league entry.
- Keep team-role checks tied to an active assignment and an active membership (access rule 19, supporting).
- Resolve organization from `:orgId` or from the referenced resource. A requested view role the caller does not hold grants nothing, and no target data is read before that check.

## Non-goals

- Application screens (WEB-2, MOB-2). No web or mobile UI in this ticket.
- `POST /v1/me/deep-links/resolve` as a shipped route: tickets assign that to BE-25; the pilot plan defers automatic deep-link role switching (BE-25, WEB-23, MOB-18). See FLAG FOR TECH LEAD.
- BE-1 schema (`slug`, branding tables, `platform_staff`) and BE-2 derived-branding computation.
- Owner Portal, `authz.is_owner_portal()`, platform routes.
- Enabling League Admin, BE-15, limited admin levels, or deleting `app.league_membership` rows.
- Changing payload keys on the workspaces contract.

## Done when

- A1. `GET /v1/me/workspaces` returns only the caller's organizations and only roles that caller holds. Payload keys match the contract below. Suspended organizations and ended memberships are omitted once those states exist.
- A2. Badge counts: `roleContexts[].badgeCount` is distinct unread notices and unread chat messages visible in that organization and role; `organizations[].badgeCount` is the union without double-counting; `0` when nothing is unread.
- A3. Helpers exist with the signatures in the plan: `authz.is_platform_owner()`, `authz.is_league_admin_for_org(p_org)`, `authz.has_team_role(p_team, p_role_key)`, `authz.is_game_sideline_assistant(p_event)`. Cross-org and cross-league isolation holds in pgTAP with two organizations.
- A4. Access rule 30: League Admin-only user, and a League Admin who also holds another role and explicitly requests League Admin, get no database rows or writes and are denied by the API, separately for finance, refunds, settings and children's records, including direct league routes, exports and workspace lists. Independent club roles the same person holds still work.
- A5. Pilot staff roles on the list are full Org Admin, Coach and Team Mom (`team_manager`); parents keep family access. Limited admin levels, League Admin, registrar, treasurer and other non-pilot staff roles do not appear as usable roles. Treasurer gets no login from this list.
- A6. Unauthenticated callers get 401. A caller in org A cannot read org B through this list or through a resource path. An ended team assignment grants no access. A client-selected role the caller does not hold grants nothing. No `X-Org-Id` or `X-Active-Role` header is required or read.
- A7. Deep-link rule for this ticket: any request that names a target organization, team or resource checks membership and held role before reading target rows. Failure returns a denial with no resource names or child data. (The dedicated resolve route is out of scope unless Tech Lead pulls BE-25 in.)

## Out of scope

- Building or restyling S-01 / S-02.
- `GET /v1/public/orgs/:slug/branding` and `PATCH /v1/admin/orgs/:orgId/branding` (BE-2).
- Family Profile, notices pagination, home/actions (BE-16, BE-20).
- Creating `app.game_sideline_assistant` (later ticket). The helper is still named in BE-3; see FLAG.
- Applying migrations to staging or production. Owner only.

## What changes

- **Data:** one migration after 133. New and replaced `authz` functions; League Admin helpers return empty; league RLS and league command functions stop granting access; optional indexes listed in the plan. No row deletes. `app.league_membership` stays.
- **API:** `GET /v1/me/workspaces`. League routes deny League Admin. `GET /v1/me` `admin.leagueCount` becomes 0 while rule 30 is on. Contracts: new workspaces schema; add `forbidden` only if Tech Lead accepts that code (FLAG). No header-based org or role.
- **Screens:** none.

## FLAG FOR TECH LEAD

Repo conflicts. Payload keys on `GET /v1/me/workspaces` stay exactly as in `02-api-contracts.md`. These items need a decision before build:

1. **Error code `forbidden`.** Blueprint permission-denied is HTTP 403 `forbidden`. Repo `packages/contracts/src/errors.ts` has no `forbidden`. Current gates use 404 `not_found` so existence stays hidden (`apps/api/src/db/queries/authz.ts`). Rule 30 tests in the ticket ask for 403 `forbidden`. Do not change workspaces payload keys. Decide 403 `forbidden` vs keep 404 `not_found` for League Admin and unheld roles.
2. **`authz.is_org_admin(p_org)`.** Blueprint still calls it. Migration `20261202000046_46_drop_role_checks.sql` dropped it. ADR 0015: every check names a permission. Plan uses `authz.has_permission` / `holds_permission` and does not restore `is_org_admin`.
3. **League helper names in schema 3.17.** Rule 30 lists `authz.my_admin_area_league_ids_mfa`. Migration 82 dropped that function and added `authz.my_admin_area_league_ids()`. Plan shuts down the live names.
4. **Own `league_membership` row.** Policy `league_membership_select` lets `adult_id = current_adult_id()` read the caller's own row even without `league_admins.read`. Rule 30 says deny every League Admin request. Plan hides league-area reads; confirm whether the caller's own membership row must also return 0 rows during the pilot.
5. **League invite accept during the pilot.** `app.accept_league_invite` is executable by `authenticated`. Accepting writes a membership. Plan: keep the row write only if Tech Lead wants invites to accumulate for after the pilot; otherwise refuse accept/lookup for league invites until League Admin is enabled. Membership rows already stored are kept either way.
6. **Workspaces `leagues` array.** Contract example includes `{ "role": "league_admin" }`. Rule 30 workspace lists must not offer League Admin. Plan keeps the `leagues` key and returns `[]` during the pilot.
7. **Branding object.** Workspaces `branding` matches the public branding payload, including `derived.{light,dark}`. That cache is BE-2. BE-3 depends on BE-1 only. Confirm BE-3 waits for BE-2, or returns branding fields BE-1 can fill and BE-2 later completes, without renaming keys.
8. **`slug`.** Workspaces returns `slug`. Column is BE-1 (spec 133). BE-3 build starts after 133 merges.
9. **`isPlatformOwner`.** Helper needs `app.platform_staff` from 133. Later schema also requires Google allow-list and `authz.has_verified_owner_session()`. Owner Portal is deferred. Plan: `isPlatformOwner` is true only for an active `platform_staff` row; it grants no club data.
10. **`entitlements`.** Contract lists `core.unlimited` and `addon.equipment_uniforms`. Tables `app.org_entitlement` / `app.addon_catalog` are not in the repo. Plan returns `[]` until those tables exist, keeping the key. Confirm.
11. **`sidelineAssistantAssignments`.** Contract requires the key. Table `app.game_sideline_assistant` is not in the repo. Plan returns `[]` and, if the helper is created now, a stub that returns false until the table exists. Confirm stub vs defer the helper.
12. **Suspended organizations.** Workspaces omit suspended orgs. `app.organization` has `approval` (`waiting`/`approved`/`declined`), not `status` `active`/`suspended`. Plan omits nothing for suspension until a status column exists; confirm whether `waiting`/`declined` orgs are listed.
13. **Parent is not a membership.** Repo parents are guardians. Contract role key is `parent`. Plan derives `parent` from active guardianship plus an active registration in that org.
14. **`team_manager`.** Team Mom role is seeded in BE-1. Repo roles today: `org_admin`, `coach`, `registrar`, `treasurer`, `league_admin`.
15. **Registrar and treasurer.** BE-3 AC (packets 6–7) disables non-pilot staff roles in API and RLS. Existing tests expect registrar season reads and treasurer denials on commands they do not hold. Confirm BE-3 turns those roles off now, or BE-17 owns treasurer (rule 20) and registrar.
16. **Deep-link endpoint.** User scope for this brief includes deep-link auto role switch with no data fetched before the role check. Ticket BE-25 owns `POST /v1/me/deep-links/resolve`. Pilot plan section 6 defers BE-25. Plan keeps the pre-fetch denial rule on BE-3 helpers and existing resource routes; the resolve route stays BE-25 unless you pull it in. Contract for that route is copied below so the rule is visible.
17. **`has_team_role` season check.** Blueprint helper checks active assignment, active membership and non-archived team. Existing `authz.my_team_ids_with` also requires a non-archived season. Plan keeps the season check.
18. **Existing league tests.** pgTAP `110_no_second_step.sql` and API `league-isolation.test.ts` (and others) expect a League Admin to read their league. Rule 30 will fail those tests until the tests-first agent rewrites them to expect denial. That rewrite is in scope for the test agent, not a silent skip.
19. **`GET /v1/me` `admin.leagueCount`.** Driven by `authz.my_league_area_ids()`. After rule 30 it must be 0 for a League Admin. Confirm that `GET /v1/me` stays otherwise unchanged.
20. **Migration number.** Next file on `main` is 102. Spec 133 may take 102. Assign the BE-3 migration number after 133 lands.
21. **Badge visibility by role.** Contract: parent badge includes only that parent's family and teams. Org Admin vs Coach vs Team Mom unread sets are not fully specified. Confirm the visibility rule per role before the test agent pins counts.
22. **Unauthenticated vs no profile.** `GET /v1/me` is open without a profile. Workspaces is not on that allow-list, so a signed-in user with no profile currently gets 409 `profile_required`. Confirm workspaces stays behind the profile gate.

## Open questions

Only the owner must answer these (also listed as FLAGs above):

1. League Admin denial: 403 `forbidden` (blueprint / ticket) or 404 `not_found` (current API)?
2. During the pilot, may a League Admin still accept a league invite and still read their own `league_membership` row?
3. Does BE-3 wait for BE-2 before returning `branding.derived`?
4. Do registrar and treasurer lose access in BE-3, or only League Admin and the four limited admin levels?
5. Pull `POST /v1/me/deep-links/resolve` into BE-3, or leave it on BE-25 as the pilot plan says?

## Plan

**Approach.** One migration shuts League Admin at the helper layer so every policy and command that calls those helpers fails closed. New helpers follow ADR 0002: `STABLE SECURITY DEFINER`, `SET search_path = ''`, live reads, no JWT role cache. `GET /v1/me/workspaces` runs as the caller through `asUser()`, same as other `/v1/me` routes. Organization is never taken from a header. Existing permission helpers stay. No client writes. No PostgREST.

**Not built:** screens, branding editor, Owner Portal, League Admin enablement, deep-link resolve route (unless question 5 says otherwise).

### Migration / function outline

File name: assigned after spec 133 (FLAG 20). Bodies copied from live `pg_get_functiondef` where a function is replaced.

**New helpers** (all `language sql stable security definer set search_path = ''`):

```sql
authz.is_platform_owner() returns boolean
-- true iff app.platform_staff has an active platform_owner row for authz.current_adult_id().
-- Requires spec 133. Grants no organization rows.

authz.is_league_admin_for_org(p_org uuid) returns boolean
-- Pilot body: select false. Independent clubs (league_id is null) stay isolated after the pilot as well.
-- Post-pilot body stays commented until a separately approved migration.

authz.has_team_role(p_team uuid, p_role_key text) returns boolean
-- active team_assignment for current adult, matching role_key, ended_at is null, status = 'active',
-- membership active, team not archived, season not archived (FLAG 17).

authz.is_game_sideline_assistant(p_event uuid) returns boolean
-- FLAG 11: stub select false until app.game_sideline_assistant exists.
```

**Replace league helpers so they grant no League Admin access** (keep signatures):

- `authz.my_league_ids_with(p_permission app.permission_key) returns setof uuid` → empty set
- `authz.my_league_ids_holding(p_permission app.permission_key) returns setof uuid` → empty set
- `authz.has_league_permission(p_league uuid, p_permission app.permission_key) returns boolean` → false
- `authz.holds_league_permission(p_league uuid, p_permission app.permission_key) returns boolean` → false
- `authz.my_league_area_ids() returns setof uuid` → empty set
- `authz.my_admin_area_league_ids() returns setof uuid` → only leagues of orgs in `authz.my_admin_area_org_ids()` (club admin who is not a League Admin still sees the league row the current policy already allows through org admin area). Drop the `my_league_ids_with('league.read')` union.

**SECURITY DEFINER vs INVOKER, and search_path.**

- Every `authz.*` helper above: `SECURITY DEFINER`, `STABLE`, `SET search_path = ''`. Same as ADR 0002 and migration 59. `REVOKE ALL` from `public`, `anon`; `GRANT EXECUTE` to `authenticated`, `api_service` only where the API or a policy must call it. `is_league_admin_for_org` may stay executable by `authenticated` and still return false.
- Workspaces read: prefer `SECURITY INVOKER` SQL in the API transaction as `authenticated`, so RLS still applies. If branding or derived rows are not selectable by a member, add one `app.my_workspaces()` **`SECURITY DEFINER`** read with `search_path = ''` that returns only the caller's organizations and the branding columns the contract names. It must not return another adult's roles.
- League command functions (`app.league_admins`, `app.league_member_orgs`, `app.league_activity`, `app.accept_league_invite`, lookups): remain `SECURITY DEFINER` with `search_path = ''`. After helper shutdown they return no rows or refuse, per FLAG 5.
- No helper is `SECURITY INVOKER` if it must read `app.platform_staff` or branding tables the caller cannot select. Catalog guard: every `SECURITY DEFINER` function keeps `search_path = ''`.

**Policies.**

- Inventory every policy, view and function that reads `app.league_membership` or calls a league helper (schema 3.17). After the helper change, League Admin SELECT on `app.league`, league activity, member-org lists and any future finance/settings/children policies that OR in `is_league_admin_for_org` yield no League Admin access.
- `league_select` today: `id in (select authz.my_admin_area_league_ids())`. After the change, League Admin-only users see no league row through `league.read`. Org admins still see their club's league through admin-area orgs.
- `league_membership_select`: FLAG 4.
- No new table in BE-3 unless Tech Lead adds entitlements here. Existing tables keep RLS on. Direct writes stay revoked.
- FORCE ROW LEVEL SECURITY: repo does not use it today; do not add it in this ticket unless the owner asks.

**Indexes** (add only if missing; existing ones already cover the common lookups):

- Keep: `membership_active_by_adult (adult_id, organization_id) where status = 'active'`; `team_assignment_active_by_adult (adult_id) where status = 'active'`; `team_assignment_active_by_team`; `league_membership_active_by_adult`; `notice_by_recipient`; `notice_by_org`; `notice_unread_urgent`.
- Add if the workspaces query needs it: `team_assignment (adult_id, team_id, role_key) where status = 'active'`.
- Badge counts: unread notices `(recipient_adult_id, organization_id) where read_at is null` if the planner needs it; chat unread already keyed by `chat_room_state (team_id, adult_id)`.

**Role list rules for workspaces.**

- Include org if the caller has an active membership or active team assignment, or is an active guardian of a child with an active registration in that org.
- `roles`: held keys only. Map Team Mom to `team_manager`. Include `parent` when FLAG 13 holds. Omit `league_admin`, limited admin levels, `registrar`, `treasurer` while those roles are off (FLAG 15).
- `teamAssignments`: active assignments only.
- Omit ended memberships. Treasurer: no login from this list.

**Org resolution.** New routes use `:orgId`. Existing routes (`/v1/teams/:teamId/...`, `/v1/children/:childId/...`, chat by team) keep their paths; the server loads the resource, then checks access. Ignore `X-Org-Id` and `X-Active-Role` if a client sends them.

**Requested view role.** Where an endpoint accepts `role` or `asRole`, the caller must hold that role in the resolved organization. Check before reading the view's data.

### Exact endpoint contract (copied from 02-api-contracts.md; keys unchanged)

#### `GET /v1/me/workspaces` `[NEW]`
- **Roles:** Any authenticated user. Powers the role switcher (lists **only** roles the user actually holds across orgs/leagues).
- **Response `200`:**
```json
{
  "isPlatformOwner": false,
  "leagues": [
    { "leagueId": "11ab...", "leagueName": "Hill Country Youth League", "role": "league_admin" }
  ],
  "sidelineAssistantAssignments": [],
  "organizations": [
    {
      "organizationId": "9a1f...",
      "slug": "oakridge-youth",
      "name": "Oakridge Youth",
      "branding": {
        "brand_primary_hex": "#0F2A56",
        "brand_secondary_hex": "#C0C0C0",
        "logo_url": "https://cdn.example.com/workspaces/8f3c2a10/logo-light.png",
        "logo_dark_url": "https://cdn.example.com/workspaces/8f3c2a10/logo-dark.png",
        "mark_url": "https://cdn.example.com/workspaces/8f3c2a10/mark.svg",
        "mark_dark_url": "https://cdn.example.com/workspaces/8f3c2a10/mark-dark.svg",
        "theme_mode_default": "light",
        "version": 3,
        "updated_at": "2026-12-29T01:30:00Z",
        "derived": {
          "light": {
            "algorithm_version": "1.4.0",
            "requested_mode": "light",
            "effective_mode": "light",
            "rule": "club-colors",
            "primary_hex": "#0F2A56",
            "primary_hover_hex": "#0D254C",
            "primary_pressed_hex": "#0C2245",
            "primary_border_hex": "#0F2A56",
            "on_primary_hex": "#FFFFFF",
            "accent_hex": "#0F2A56",
            "on_accent_hex": "#FFFFFF",
            "link_hex": "#0F2A56",
            "focus_ring_hex": "#0084FF",
            "background_hex": "#F4F6F9",
            "surface_hex": "#FFFFFF",
            "surface_raised_hex": "#FFFFFF",
            "brand_surface_hex": "#0F2A56",
            "on_brand_surface_hex": "#FFFFFF",
            "primary_fallback": false,
            "accent_fallback": false,
            "contrast_ratio": 14.13,
            "warnings": [
              "Accent: secondary club color is below 3:1; club primary used instead."
            ],
            "component_colors": {
              "button-primary-pressed": "#0C2245",
              "button-primary-pressed-text": "#FFFFFF",
              "button-primary-disabled": "#E2E8F0",
              "button-primary-disabled-text": "#526075",
              "surface-hover": "#EDF1F6",
              "surface-pressed": "#E6EBF1",
              "surface-pressed-text": "#081426",
              "surface-disabled": "#F4F6F9",
              "surface-disabled-text": "#526075",
              "accent-button": "#0F2A56",
              "accent-button-hover": "#0D254C",
              "accent-button-pressed": "#0C2245",
              "on-accent-button": "#FFFFFF",
              "chip-not-going": "#EDF1F6",
              "chip-not-going-pressed": "#E2E8F0",
              "chip-not-going-text": "#334155",
              "chip-not-going-border": "#6D7B8F",
              "chip-not-going-icon": "#334155",
              "marker-time-changed": "#FDF1DC",
              "marker-time-changed-text": "#8F5700",
              "marker-time-changed-border": "#8F5700",
              "marker-time-changed-highlight": "#FBE3B8",
              "marker-updated": "#EAF2FF",
              "marker-updated-text": "#0052CC",
              "marker-updated-border": "#0052CC",
              "snackbar": "#081426",
              "snackbar-text": "#FFFFFF",
              "snackbar-hint": "#DCEAFF",
              "snackbar-action": "#C0C0C0",
              "snackbar-action-pressed": "#162640",
              "snackbar-border": "#081426",
              "badge": "#B83219",
              "badge-text": "#FFFFFF",
              "badge-ring": "#FFFFFF",
              "badge-ring-surface": "#FFFFFF",
              "border-subtle": "#E2E8F0",
              "border-control": "#838FA1",
              "border-control-hover": "#6D7B8F",
              "border-control-focus": "#0084FF",
              "border-control-error": "#B83219",
              "border-control-disabled": "#E2E8F0",
              "input-border": "#838FA1",
              "checkbox-border": "#838FA1",
              "radio-border": "#838FA1",
              "toggle-off": "#838FA1",
              "toggle-off-border": "#838FA1",
              "toggle-off-thumb": "#FFFFFF",
              "toggle-off-hover": "#6D7B8F",
              "toggle-on": "#0F2A56",
              "toggle-on-border": "#0F2A56",
              "toggle-on-thumb": "#FFFFFF",
              "choice-checked": "#0F2A56",
              "choice-checked-indicator": "#FFFFFF",
              "toggle-disabled": "#E2E8F0",
              "toggle-disabled-thumb": "#526075",
              "primary-subtle-pressed": "#E7EAEE",
              "primary-subtle-pressed-text": "#0F2A56",
              "primary-subtle-pressed-icon": "#0F2A56",
              "primary-subtle-pressed-border": "#0F2A56",
              "accent-subtle-pressed": "#E7EAEE",
              "accent-subtle-pressed-text": "#0F2A56",
              "accent-subtle-pressed-icon": "#0F2A56",
              "accent-subtle-pressed-border": "#0F2A56",
              "button-neutral-pressed": "#E6EBF2",
              "button-neutral-pressed-text": "#081426",
              "button-neutral-pressed-icon": "#081426",
              "button-neutral-pressed-border": "#6D7B8F",
              "link-pressed": "#E7EAEE",
              "link-pressed-text": "#0F2A56",
              "link-pressed-icon": "#0F2A56",
              "chip-going-pressed": "#D8F0E2",
              "chip-going-pressed-text": "#146C3B",
              "chip-going-pressed-icon": "#146C3B",
              "chip-going-pressed-border": "#146C3B",
              "chip-primary-pressed": "#E7EAEE",
              "chip-primary-pressed-text": "#0F2A56",
              "chip-primary-pressed-icon": "#0F2A56",
              "chip-primary-pressed-border": "#0F2A56",
              "chip-warning-pressed": "#FCE9CC",
              "chip-warning-pressed-text": "#8F5700",
              "chip-warning-pressed-icon": "#8F5700",
              "chip-warning-pressed-border": "#8F5700",
              "chip-danger-pressed": "#FCE5E0",
              "chip-danger-pressed-text": "#B83219",
              "chip-danger-pressed-icon": "#B83219",
              "chip-danger-pressed-border": "#B83219",
              "chip-info-pressed": "#DEEBFF",
              "chip-info-pressed-text": "#0052CC",
              "chip-info-pressed-icon": "#0052CC",
              "chip-info-pressed-border": "#0052CC",
              "segment-pressed": "#CBD5E1",
              "segment-pressed-text": "#334155",
              "segment-pressed-icon": "#334155",
              "tab-pressed": "#E6EBF2",
              "tab-pressed-text": "#526075",
              "tab-pressed-icon": "#526075",
              "list-row-pressed": "#E6EBF1",
              "list-row-pressed-text": "#081426",
              "list-row-pressed-icon": "#081426",
              "brand-surface-pressed": "#233C64",
              "brand-surface-pressed-text": "#FFFFFF",
              "brand-surface-pressed-icon": "#FFFFFF",
              "brand-control": "#1D3760",
              "brand-control-text": "#FFFFFF",
              "brand-control-pressed": "#223B64",
              "brand-control-pressed-text": "#FFFFFF",
              "brand-control-pressed-icon": "#FFFFFF",
              "brand-control-pressed-border": "#FFFFFF",
              "list-row-pressed-secondary": "#334155",
              "list-row-pressed-muted": "#526075",
              "brand-surface-pressed-secondary": "#FFFFFF"
            }
          },
          "dark": {
            "algorithm_version": "1.4.0",
            "requested_mode": "dark",
            "effective_mode": "dark",
            "rule": "club-colors",
            "primary_hex": "#0069FD",
            "primary_hover_hex": "#005CDF",
            "primary_pressed_hex": "#0054CA",
            "primary_border_hex": "#0069FD",
            "on_primary_hex": "#FFFFFF",
            "accent_hex": "#C0C0C0",
            "on_accent_hex": "#FFFFFF",
            "link_hex": "#C0C0C0",
            "focus_ring_hex": "#0084FF",
            "background_hex": "#081426",
            "surface_hex": "#0F1D33",
            "surface_raised_hex": "#162640",
            "brand_surface_hex": "#0F2A56",
            "on_brand_surface_hex": "#FFFFFF",
            "primary_fallback": true,
            "accent_fallback": false,
            "contrast_ratio": 4.73,
            "warnings": [
              "Primary button: club color is below 3:1 against surrounding surfaces; Sideline Blue used."
            ],
            "component_colors": {
              "button-primary-pressed": "#0054CA",
              "button-primary-pressed-text": "#FFFFFF",
              "button-primary-disabled": "#162640",
              "button-primary-disabled-text": "#A9BBD6",
              "surface-hover": "#1B2C48",
              "surface-pressed": "#1F3961",
              "surface-pressed-text": "#FFFFFF",
              "surface-disabled": "#0F1D33",
              "surface-disabled-text": "#A9BBD6",
              "accent-button": "#0069FD",
              "accent-button-hover": "#005CDF",
              "accent-button-pressed": "#0054CA",
              "on-accent-button": "#FFFFFF",
              "chip-not-going": "#1B2C48",
              "chip-not-going-pressed": "#223553",
              "chip-not-going-text": "#DCEAFF",
              "chip-not-going-border": "#7189AA",
              "chip-not-going-icon": "#DCEAFF",
              "marker-time-changed": "#3A2A12",
              "marker-time-changed-text": "#FCD38D",
              "marker-time-changed-border": "#FCD38D",
              "marker-time-changed-highlight": "#4D3514",
              "marker-updated": "#16345F",
              "marker-updated-text": "#BFDBFE",
              "marker-updated-border": "#BFDBFE",
              "snackbar": "#1E3252",
              "snackbar-text": "#FFFFFF",
              "snackbar-hint": "#DCEAFF",
              "snackbar-action": "#C0C0C0",
              "snackbar-action-pressed": "#12213A",
              "snackbar-border": "#7189AA",
              "badge": "#B83219",
              "badge-text": "#FFFFFF",
              "badge-ring": "#FFFFFF",
              "badge-ring-surface": "#FFFFFF",
              "border-subtle": "#29405F",
              "border-control": "#5C759B",
              "border-control-hover": "#7189AA",
              "border-control-focus": "#0084FF",
              "border-control-error": "#FFB4A3",
              "border-control-disabled": "#29405F",
              "input-border": "#5C759B",
              "checkbox-border": "#5C759B",
              "radio-border": "#5C759B",
              "toggle-off": "#5C759B",
              "toggle-off-border": "#5C759B",
              "toggle-off-thumb": "#FFFFFF",
              "toggle-off-hover": "#7189AA",
              "toggle-on": "#0069FD",
              "toggle-on-border": "#0069FD",
              "toggle-on-thumb": "#FFFFFF",
              "choice-checked": "#0069FD",
              "choice-checked-indicator": "#FFFFFF",
              "toggle-disabled": "#162640",
              "toggle-disabled-thumb": "#A9BBD6",
              "primary-subtle-pressed": "#0C2E5F",
              "primary-subtle-pressed-text": "#4D96FE",
              "primary-subtle-pressed-icon": "#4D96FE",
              "primary-subtle-pressed-border": "#4D96FE",
              "accent-subtle-pressed": "#313C4E",
              "accent-subtle-pressed-text": "#C0C0C0",
              "accent-subtle-pressed-icon": "#C0C0C0",
              "accent-subtle-pressed-border": "#C0C0C0",
              "button-neutral-pressed": "#223553",
              "button-neutral-pressed-text": "#FFFFFF",
              "button-neutral-pressed-icon": "#FFFFFF",
              "button-neutral-pressed-border": "#7189AA",
              "link-pressed": "#0C2E5F",
              "link-pressed-text": "#4D96FE",
              "link-pressed-icon": "#4D96FE",
              "chip-going-pressed": "#193F2D",
              "chip-going-pressed-text": "#A7F3C4",
              "chip-going-pressed-icon": "#A7F3C4",
              "chip-going-pressed-border": "#A7F3C4",
              "chip-primary-pressed": "#0C2E5F",
              "chip-primary-pressed-text": "#4D96FE",
              "chip-primary-pressed-icon": "#4D96FE",
              "chip-primary-pressed-border": "#4D96FE",
              "chip-warning-pressed": "#44321A",
              "chip-warning-pressed-text": "#FCD38D",
              "chip-warning-pressed-icon": "#FCD38D",
              "chip-warning-pressed-border": "#FCD38D",
              "chip-danger-pressed": "#52231B",
              "chip-danger-pressed-text": "#FFB4A3",
              "chip-danger-pressed-icon": "#FFB4A3",
              "chip-danger-pressed-border": "#FFB4A3",
              "chip-info-pressed": "#193A62",
              "chip-info-pressed-text": "#BFDBFE",
              "chip-info-pressed-icon": "#BFDBFE",
              "chip-info-pressed-border": "#BFDBFE",
              "segment-pressed": "#263A58",
              "segment-pressed-text": "#DCEAFF",
              "segment-pressed-icon": "#DCEAFF",
              "tab-pressed": "#223553",
              "tab-pressed-text": "#A9BBD6",
              "tab-pressed-icon": "#A9BBD6",
              "list-row-pressed": "#1F3961",
              "list-row-pressed-text": "#FFFFFF",
              "list-row-pressed-icon": "#FFFFFF",
              "brand-surface-pressed": "#233C64",
              "brand-surface-pressed-text": "#FFFFFF",
              "brand-surface-pressed-icon": "#FFFFFF",
              "brand-control": "#1D3760",
              "brand-control-text": "#FFFFFF",
              "brand-control-pressed": "#223B64",
              "brand-control-pressed-text": "#FFFFFF",
              "brand-control-pressed-icon": "#FFFFFF",
              "brand-control-pressed-border": "#FFFFFF",
              "list-row-pressed-secondary": "#DCEAFF",
              "list-row-pressed-muted": "#A9BBD6",
              "brand-surface-pressed-secondary": "#FFFFFF"
            }
          }
        }
      },
      "roles": ["org_admin", "coach", "parent"],
      "badgeCount": 5,
      "roleContexts": [
        { "role": "org_admin", "contextLabel": "Oakridge Youth", "badgeCount": 2 },
        { "role": "coach", "contextLabel": "Junior Varsity Tackle", "badgeCount": 1 },
        { "role": "parent", "contextLabel": "Taylor Family · 2 athletes", "badgeCount": 4 }
      ],
      "teamAssignments": [
        { "teamId": "44cd...", "teamName": "Junior Varsity Tackle", "role": "coach", "position": "head" }
      ],
      "entitlements": ["core.unlimited", "addon.equipment_uniforms"]
    }
  ]
}
```

#### Workspaces, badges and deep links (same source; behaviour for badges)

`GET /v1/me/workspaces` supports the **Organizations** section of the mobile Switch Role sheet (S-01). It returns only active organizations where the signed-in user has a current membership or team assignment, and only that user's roles in each organization. Suspended organizations and ended memberships are omitted. No login is issued for a Treasurer.

- `roleContexts[].badgeCount` is the number of distinct unread notices and unread chat messages visible to the user in that organization and role. A parent badge includes only that parent's family and teams.
- `organizations[].badgeCount` counts the union of those unread items across the user's roles, without double-counting an item visible in more than one role. Return 0 when there is nothing unread. Clients may display counts above 99 as "99+".
- Refresh after switching, reading a notice or chat message, or receiving a live chat or notice update.
- Switching organizations clears the previous organization's in-memory screen data and opens For You for the selected role. Platform Owner is not a mobile role.

`POST /v1/me/deep-links/resolve` must complete before the client loads the target screen or displays cached target data.

Request:
```json
{
  "organizationId": "9a1f6c20-0000-4000-8000-000000000001",
  "screenId": "C-07",
  "resourceId": "44cd6c20-0000-4000-8000-000000000002",
  "currentOrganizationId": "9a1f6c20-0000-4000-8000-000000000001",
  "currentRole": "parent"
}
```

Response `200`:
```json
{
  "organizationId": "9a1f6c20-0000-4000-8000-000000000001",
  "teamId": "44cd6c20-0000-4000-8000-000000000003",
  "activeRole": "coach",
  "needsRoleSwitch": true,
  "toast": "Switched to Coach · 12U Football"
}
```

- The server derives the roles allowed for `screenId` from its own screen-to-role rules and checks membership and team scope. It reads only the identifiers needed for this authorization check.
- If the current organization and role can open the target, keep them and return `needsRoleSwitch: false` and `toast: null`. Otherwise, if the user holds an allowed role for that target, return that role with `needsRoleSwitch: true`. If several roles qualify, use a fixed order: `coach`, `team_manager`, `parent`, `org_admin`, considering only roles allowed for that screen. For an organization-wide screen, the toast uses the organization name instead of a team name.
- Only after a successful response does the client switch context, show the toast and fetch the screen. Every subsequent target request uses the returned organization or target resource in its path, passes the returned role where that endpoint accepts a view parameter, and checks access again.
- If the user lacks the role or access, or the organization is suspended or unknown, return 403 `forbidden` with the generic message "You don't have access to this page." Show Permission-Denied with **Back to Home**, which opens the user's own For You (or the signed-in no-organization screen). Do not fetch, prefetch or reveal target content, and do not cache this response.
- Signed-out users sign in first, then repeat the same resolution step. Owner Portal links are web-only.

E001: `GET /v1/me/workspaces` — Signed in — Returns only the caller's active organizations with a badge count for each organization and role. Only the caller's roles, with `contextLabel`, branding and `sidelineAssistantAssignments: [{eventId, teamId, startsAt}]`. Sideline Assistant is a per-game assignment, not a switchable role.

E002: `POST /v1/me/deep-links/resolve` — Signed in — Auto-switch when the caller holds an allowed role; otherwise generic 403 `forbidden`. Client loads no target data before success. (BE-25 unless pulled in.)

**Errors for workspaces (from API section 2, pending FLAG 1 and 22):** 401 `unauthenticated`; 409 `profile_required` if the profile gate stays; denial with no org payload.

### How each touched rule is kept

- **I:** helpers + RLS; two-org fixtures; League Admin is not a cross-org grant; workspaces never lists another user's clubs.
- **II:** workspaces fields are org identity, branding, roles, team names, badge counts. No medical, address, document or payment fields. API logs no response bodies with personal data.
- **IV:** no audit row is updated or deleted. League membership history stays.
- **XII:** no background-check table is added or opened. League Admin cannot read another club's compliance rows.

### Tests first (separate agent; each fails before the build)

pgTAP and API. Fixtures: at least two organizations; include a standalone org (`league_id` null) and two leagues where useful. Do not pin whole lists.

**pgTAP**

- Helpers: signatures, `prosecdef`, `search_path = ''`, grants; `is_league_admin_for_org` false for member-club org, other league, independent org.
- League helpers return empty / false for an active League Admin.
- `has_team_role`: true for active coach on own team; false after assignment end, membership end, archived team, other org's team, wrong role key.
- Cross-tenant: League Admin of league A, League Admin of league B, org admin A, coach A, Team Mom A (once seeded), parent A, registrar/treasurer as decided, outsider, `anon`. Each persona × league tables and a sample of club tables (season, membership, child, fees): League Admin gets 0 rows / no write.
- League Admin who is also org admin of club A: club A access remains; league routes still deny; club B still denied.
- Catalog guards still pass.

**API**

- Unauthenticated `GET /v1/me/workspaces` → 401.
- Each allowed role: parent, org_admin, coach, team_manager — list contains only held roles; badge keys present.
- Multi-org user: two orgs, different roles; list has both; org B resource path as org A user denied; no data from the other org in the list.
- League Admin denied: league-only user and dual-role user requesting League Admin; `/v1/admin/leagues`, `/v1/admin/leagues/:leagueId`, activity, listing; finance, refunds, settings, children's records; workspaces `leagues` is `[]`; `GET /v1/me` `leagueCount` is 0.
- Cross-organization resource access denied.
- Requested view role not held: denied, no target payload.
- Headers `X-Org-Id` / `X-Active-Role` ignored.
- Ended assignment: team disappears from `teamAssignments` and coach routes deny.

### Security-review checklist

- [ ] League helpers fail closed; no remaining policy reads `league_membership` for authorization without going through a helper that returns empty.
- [ ] `SECURITY DEFINER` functions have `search_path = ''`; `anon` cannot execute them.
- [ ] Workspaces definer read, if any, cannot be used to list another adult's orgs or roles.
- [ ] No `X-Org-Id` / `X-Active-Role` trust.
- [ ] Denial responses contain no child, team or foreign-org data.
- [ ] Role check happens before target reads (deep-link rule).
- [ ] Dual-role League Admin cannot escalate by requesting League Admin.
- [ ] Independent club (`league_id` null) stays invisible to every League Admin.
- [ ] Logs and errors contain no tokens, emails, phones or child fields.
- [ ] No service-role SQL. No PostgREST.
- [ ] `platform_staff` read does not grant club data.
- [ ] Existing audit append-only triggers unchanged.

### scripts/verify plan

- This brief-only pull request: `scripts/verify --quick` (docs/specs only).
- After approval, tests first, then build: `scripts/verify --quick` during work.
- Full lane done: one full `scripts/verify` (Docker; phone flows need a simulator). `VERIFY_E2E=0` is not green. Report which tier ran.
- pgTAP: `supabase test db` via verify. API: new `workspaces.test.ts` and league-denial cases, `// areas:` line 1; map new files in `e2e/selection/areas.ts`.

### Rollout

1. Owner approves this brief.
2. Spec 133 (BE-1) merges first. BE-2 if FLAG 7 requires derived branding.
3. Tests-first agent writes pgTAP + API tests; they fail.
4. Builder adds migration, contracts, route, league denial; existing league tests updated only as the new tests require.
5. Security review, then full `scripts/verify`.
6. Owner merges. Owner applies the migration to staging through the normal process. This agent does not touch remote databases.
7. League Admin membership rows remain for a later post-pilot migration. Do not auto-enable League Admin.
8. WEB-2 / MOB-2 consume `GET /v1/me/workspaces` after this lands.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written (brief-only pull request; no application code, no migration)

### Changed after approval

### Deferred

- BE-25 deep-link resolve route, unless the owner pulls it into this ticket.
- Post-pilot League Admin (BE-15).
