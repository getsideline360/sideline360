# 137 — RLS helpers, workspaces list, and League Admin off for the pilot

**Lane:** full — who can read or change whose data (row-level security, `authz` functions, roles); children's personal data reachable through those roles; a migration that changes authorization behaviour (`docs/rules.md` risky areas).

**Approval:** brief only. The owner (Juder Stidham) must approve this brief before any application code, migration or test is written. This pull request contains only this file.

**Depends on:** spec **136** (BE-1, parallel pull request): `app.organization.slug`, `app.org_branding`, `app.org_branding_derived`, `app.platform_staff`, `team_manager` seed, and the `public` default-privilege revoke. This brief is readable on its own; 136 is not merged on `main` as of writing.

**Ticket:** BE-3. Pilot plan window Jan 3–4, 2027. Staging drift audit (Dec 28, 2026): rule 30 is not present live or in the repo; `authz.my_league_ids_with` and `authz.my_league_ids_holding` still grant League Admin.

**Tech Lead (Dec 29, 2026):** where the blueprint is stale, the repo wins. Resolved decisions are written into this brief. BE-3 does not wait on BE-2. Deep-link resolve stays BE-25.

## Principles this change touches

Confirmed from `docs/rules.md` v2.1.0:

- **I. Tenant Isolation** — every organization table stays behind RLS that calls shared `authz` helpers; league membership never implies club data; persona × table tests use at least two organizations.
- **II. Data Minimization and the Sensitivity Split** — the workspaces list returns only the caller's own orgs, roles, branding and badge counts; no child medical fields, documents or other families' data; nothing personal in logs.
- **IV. Append-Only Audit** — this ticket writes no new audit actions. Role rows stay in place. Application roles still cannot update or delete `audit.entry`.
- **XII. Background Checks Stored as Status Only** — this ticket stores no background-check report. League Admin shutdown must not open a path to another club's compliance rows. Coach clearance itself stays on BE-32.

## What and why

A signed-in person can belong to more than one club and hold more than one role. The phone and web role switchers need one list of the clubs and roles that person actually holds, with badge counts. Today `GET /v1/me` only returns counts, and League Admin still works in the database and on `/v1/admin/leagues*`. Jason decided on Dec 28, 2026 at 10:47 PM CT that League Admin stays off until after the pilot. The server and the database must both deny every League Admin request. Organization comes from the path or the resource. The API reads neither `X-Org-Id` nor `X-Active-Role`.

## Goal

- Add the BE-3 `authz` helpers, hardened like the existing ones. Use existing permission helpers. Do not restore `authz.is_org_admin` or any `_mfa` name.
- Ship `GET /v1/me/workspaces` with the contract keys below, including badge counts.
- Enforce access rule 30 in RLS and in the API: League Admin gets no league workspace, no league writes, and 403 `forbidden` on League Admin requests. A League Admin may still read their own `league_membership` row.
- Keep team-role checks tied to an active assignment, an active membership, and a non-archived season (access rule 19, supporting).
- Resolve organization from `:orgId` or from the referenced resource. A requested view role the caller does not hold grants nothing, and no target data is read before that check.
- Pilot staff roles: Org Admin, Coach, Team Mom (`team_manager` from spec 136). Registrar is off. Treasurer login is off pending Juder Q29 (payment-link emails only). League invite accept is closed.

## Non-goals

- Application screens (WEB-2, MOB-2). No web or mobile UI in this ticket.
- `POST /v1/me/deep-links/resolve`: stays BE-25 and is deferred for the pilot (WEB-23, MOB-18).
- BE-1 schema (`slug`, branding tables, `platform_staff`) and BE-2 derived-branding computation. Until BE-2 lands, workspaces still returns the `branding` object with `derived: null`.
- Owner Portal, `authz.is_owner_portal()`, platform routes.
- Enabling League Admin, BE-15, limited admin levels, or deleting `app.league_membership` rows.
- Changing payload keys on the workspaces contract.
- Adding `organization.status` / suspended. The pilot uses existing `approval` only.
- FORCE ROW LEVEL SECURITY. `needs_mfa`. Recreating `authz.is_org_admin` or `*_mfa` helpers.

## Done when

- A1. `GET /v1/me/workspaces` returns only the caller's organizations and only roles that caller holds. Payload keys match the contract below. Ended memberships are omitted. Organizations with `approval = 'declined'` are omitted. There is no suspended status in the pilot. Until BE-2 lands, each organization's `branding` keeps its keys and `derived` is `null`.
- A2. Badge counts use the minimal visibility rule in the plan. `organizations[].badgeCount` is the union without double-counting; `0` when nothing is unread.
- A3. Helpers exist with the signatures in the plan: `authz.is_platform_owner()`, `authz.is_league_admin_for_org(p_org)`, `authz.has_team_role(p_team, p_role_key)`, `authz.is_game_sideline_assistant(p_event)`. `has_team_role` requires a non-archived season. Cross-org and cross-league isolation holds in pgTAP with two organizations.
- A4. Access rule 30: League Admin-only user, and a League Admin who also holds another role and explicitly requests League Admin, get no league-area rows or writes. Same-tenant League Admin API requests return 403 `forbidden`. Cross-tenant or unknowable access stays 404 `not_found`. Independent club roles the same person holds still work. `GET /v1/me` returns `admin.leagueCount: 0`. Workspaces `leagues` is `[]`.
- A5. Pilot staff roles on the list are full Org Admin, Coach and Team Mom (`team_manager`); parents keep family access. Limited admin levels, League Admin, registrar and treasurer do not appear as usable roles. Treasurer gets no login from this list.
- A6. Unauthenticated callers get 401. A caller in org A cannot read org B through this list or through a resource path (404 `not_found`). An ended team assignment grants no access. A client-selected role the caller does not hold grants nothing. No `X-Org-Id` or `X-Active-Role` header is required or read.
- A7. Deep-link rule for this ticket: any request that names a target organization, team or resource checks membership and held role before reading target rows. Cross-tenant failure is 404 `not_found` with no resource names or child data. Same-tenant role denial is 403 `forbidden`. (The dedicated resolve route stays BE-25.)
- A8. League invite lookup, accept and decline are closed for the pilot. Existing `league_membership` rows stay. A League Admin can still SELECT their own membership row.
- A9. A signed-in caller with no profile gets 409 `profile_required` on workspaces, same as other gated `/v1` routes. `isPlatformOwner` is true only for an active `platform_staff` owner row.

## Out of scope

- Building or restyling S-01 / S-02.
- `GET /v1/public/orgs/:slug/branding` and `PATCH /v1/admin/orgs/:orgId/branding` (BE-2).
- Family Profile routes themselves (BE-16). This ticket only adds the `forbidden` code those same-tenant denials will use.
- Creating `app.game_sideline_assistant` or entitlement tables.
- Applying migrations to staging or production. Owner only.

## What changes

- **Data:** one migration, numbered with the next free number at implementation time and renumbered on rebase. New and replaced `authz` functions; League Admin permission helpers return empty; league RLS stops granting league-area access; league invite accept/lookup/decline refuse. Optional indexes listed in the plan. No row deletes. `app.league_membership` stays. RLS stays enabled and not FORCE.
- **API:** `GET /v1/me/workspaces` behind the existing profile gate (409 `profile_required`). Until BE-2, `branding.derived` is `null`. League routes deny League Admin with 403 `forbidden` when the caller is a League Admin of that league; unknown or other-league ids stay 404 `not_found`. `GET /v1/me` `admin.leagueCount` is 0 while rule 30 is on. Contracts: new workspaces schema; add `forbidden` (403) for same-tenant role denials that drive a UI permission-denied state. No header-based org or role.
- **Screens:** none.

## FLAG FOR TECH LEAD

None remaining. Earlier flags are resolved in the plan.

## Open questions

1. **Conditional, not in scope yet:** if Juder confirms Next.js for the web app (blueprint Q3), BE-3 would allow the web app's domains to call the API (CORS), limited to web origins set in configuration. Do not plan or build CORS unless that framework decision is Next.js.

Juder Q29 still decides treasurer after the pilot. For this ticket, treasurer login stays off.

## Plan

**Approach.** One migration shuts League Admin at the helper layer so every policy and command that calls those helpers fails closed. New helpers follow ADR 0002: `STABLE SECURITY DEFINER`, `SET search_path = ''`, live reads, no JWT role cache. `GET /v1/me/workspaces` runs as the caller through `asUser()`, same as other `/v1/me` routes. Organization is never taken from a header. Existing permission helpers stay (`has_permission`, `holds_permission`, `my_org_ids_with`, `my_admin_area_org_ids`, `my_admin_area_league_ids`, `my_team_ids_with`). No `authz.is_org_admin`, no `_mfa` names, no `needs_mfa`. No client writes. No PostgREST. RLS stays enabled and not FORCE.

**Not built:** screens, branding editor, Owner Portal, League Admin enablement, deep-link resolve route, entitlement tables, sideline-assistant table, suspended-org status.

### Migration / function outline

File name: next free migration number at implementation time; renumber on rebase if 136 or another parallel brief takes that number. Bodies copied from live `pg_get_functiondef` where a function is replaced.

**New helpers** (all `language sql stable security definer set search_path = ''`):

```sql
authz.is_platform_owner() returns boolean
-- true iff app.platform_staff has an active platform_owner row for authz.current_adult_id().
-- Requires spec 136. Enough for the pilot. Grants no organization rows.
-- Later Owner Portal Google allow-list and has_verified_owner_session() are out of scope.

authz.is_league_admin_for_org(p_org uuid) returns boolean
-- Pilot body: select false. Independent clubs (league_id is null) stay isolated after the pilot as well.
-- Post-pilot body stays commented until a separately approved migration.

authz.has_team_role(p_team uuid, p_role_key text) returns boolean
-- active team_assignment for current adult, matching role_key, ended_at is null, status = 'active',
-- membership active, team not archived, season not archived.

authz.is_game_sideline_assistant(p_event uuid) returns boolean
-- stub: select false until app.game_sideline_assistant exists.
```

**Replace league helpers so they grant no League Admin access** (keep signatures):

- `authz.my_league_ids_with(p_permission app.permission_key) returns setof uuid` → empty set
- `authz.my_league_ids_holding(p_permission app.permission_key) returns setof uuid` → empty set
- `authz.has_league_permission(p_league uuid, p_permission app.permission_key) returns boolean` → false
- `authz.holds_league_permission(p_league uuid, p_permission app.permission_key) returns boolean` → false
- `authz.my_league_area_ids() returns setof uuid` → empty set
- `authz.my_admin_area_league_ids() returns setof uuid` → only leagues of orgs in `authz.my_admin_area_org_ids()`. Drop the `my_league_ids_with('league.read')` union. Do not recreate `my_admin_area_league_ids_mfa`.

**SECURITY DEFINER vs INVOKER, and search_path.**

- Every `authz.*` helper above: `SECURITY DEFINER`, `STABLE`, `SET search_path = ''`. Same as ADR 0002 and migration 59. `REVOKE ALL` from `public`, `anon`; `GRANT EXECUTE` to `authenticated` where the API or a policy must call it.
- Workspaces read: prefer `SECURITY INVOKER` SQL in the API transaction as `authenticated`, so RLS still applies. If branding or derived rows are not selectable by a member, add one `app.my_workspaces()` **`SECURITY DEFINER`** read with `search_path = ''` that returns only the caller's organizations and the branding columns the contract names. It must not return another adult's roles.
- League command functions (`app.league_admins`, `app.league_member_orgs`, `app.league_activity`, `app.accept_league_invite`, `app.lookup_league_invite`, `app.decline_league_invite`): remain `SECURITY DEFINER` with `search_path = ''`. After helper shutdown they return no league-area rows. Accept, lookup and decline refuse for the pilot.
- Catalog guard: every `SECURITY DEFINER` function keeps `search_path = ''`.

**Policies.**

- Inventory every policy, view and function that reads `app.league_membership` or calls a league helper. After the helper change, League Admin SELECT on `app.league`, league activity, member-org lists and any finance/settings/children path that would have used League Admin yield no League Admin access.
- `league_select` today: `id in (select authz.my_admin_area_league_ids())`. After the change, League Admin-only users see no league row through `league.read`. Org admins still see their club's league through admin-area orgs.
- `league_membership_select`: keep `adult_id = (select authz.current_adult_id())` so a League Admin can still read their own row. The `league_admins.read` branch grants nothing while `my_league_ids_with` is empty.
- No new table in BE-3. Existing tables keep RLS on, not FORCE. Direct writes stay revoked.

**Indexes** (add only if missing):

- Keep: `membership_active_by_adult`; `team_assignment_active_by_adult`; `team_assignment_active_by_team`; `league_membership_active_by_adult`; `notice_by_recipient`; `notice_by_org`; `notice_unread_urgent`.
- Add if the workspaces query needs it: `team_assignment (adult_id, team_id, role_key) where status = 'active'`.
- Badge counts: unread notices `(recipient_adult_id, organization_id) where read_at is null` if the planner needs it; chat unread already keyed by `chat_room_state (team_id, adult_id)`.

**Role list rules for workspaces.**

- Include org if the caller has an active membership or active team assignment, or is an active guardian of a child with an active registration in that org. Omit `approval = 'declined'`. No suspended column.
- `roles`: held keys only. Map Team Mom to `team_manager`. Include `parent` from active guardianship plus an active registration in that org. Omit `league_admin`, limited admin levels, `registrar`, `treasurer`.
- `teamAssignments`: active assignments only, non-archived team and season.
- `entitlements`: `[]` until entitlement tables exist. Keep the key.
- `sidelineAssistantAssignments`: `[]`. Keep the key.
- `leagues`: `[]`. Keep the key.
- `branding`: return the BE-1 branding fields. Until BE-2 lands, `derived` is `null`. Keep the `derived` key. After BE-2, fill `derived.{light,dark}` without renaming keys.
- Treasurer: no login from this list.
- Profile gate: workspaces is not on the no-profile allow-list. No profile → 409 `profile_required`.

**Badge visibility (minimal).**

- Count only unread notices and unread chat messages the caller can already read under existing RLS.
- Parent: only that parent's family and teams in that org.
- Coach and Team Mom: only their assigned teams in that org.
- Org Admin: notices and chat the admin can already read in that org.
- `organizations[].badgeCount` is the union of those items, without double-counting.

**Errors.**

- Cross-tenant or unknowable access: 404 `not_found`. Existence stays hidden.
- Same-tenant role denial with a UI permission-denied state: 403 `forbidden`. Add `forbidden` to `packages/contracts` (`API_ERROR_CODES`, status 403). Use it for: Org Admin on Family Profile (BE-16 will call it), non-admins on Settings, League Admin in the pilot.
- Unauthenticated: 401 `unauthenticated`.
- No profile: 409 `profile_required`.
- Existing 403 codes `not_managing` and `not_admin` stay.

**Org resolution.** New routes use `:orgId`. Existing routes (`/v1/teams/:teamId/...`, `/v1/children/:childId/...`, chat by team) keep their paths; the server loads the resource, then checks access. Ignore `X-Org-Id` and `X-Active-Role` if a client sends them.

**Requested view role.** Where an endpoint accepts `role` or `asRole`, the caller must hold that role in the resolved organization. Check before reading the view's data. Same-tenant unheld role: 403 `forbidden`. Other org: 404 `not_found`.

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

`GET /v1/me/workspaces` supports the **Organizations** section of the mobile Switch Role sheet (S-01). It returns only organizations where the signed-in user has a current membership or team assignment, and only that user's roles in each organization. Declined organizations and ended memberships are omitted. No login is issued for a Treasurer. During the pilot, `leagues` is `[]`, `entitlements` is `[]`, and `sidelineAssistantAssignments` is `[]`. Keys stay as in the example above.

- `roleContexts[].badgeCount` is the number of distinct unread notices and unread chat messages visible to the user in that organization and role, using the minimal visibility rule above. A parent badge includes only that parent's family and teams.
- `organizations[].badgeCount` counts the union of those unread items across the user's roles, without double-counting an item visible in more than one role. Return 0 when there is nothing unread. Clients may display counts above 99 as "99+".
- Refresh after switching, reading a notice or chat message, or receiving a live chat or notice update.
- Switching organizations clears the previous organization's in-memory screen data and opens For You for the selected role. Platform Owner is not a mobile role.

`POST /v1/me/deep-links/resolve` must complete before the client loads the target screen or displays cached target data. That route stays BE-25. BE-3 still requires the role check before any target read.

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
- If the user lacks the role in an organization they belong to, return 403 `forbidden` with the generic message "You don't have access to this page." Cross-tenant or unknown targets stay 404 `not_found`. Do not fetch, prefetch or reveal target content, and do not cache this response.
- Signed-out users sign in first, then repeat the same resolution step. Owner Portal links are web-only.

E001: `GET /v1/me/workspaces` — Signed in — Returns only the caller's organizations with a badge count for each organization and role. Only the caller's roles, with `contextLabel`, branding and `sidelineAssistantAssignments: [{eventId, teamId, startsAt}]`. Sideline Assistant is a per-game assignment, not a switchable role. Pilot values for `leagues`, `entitlements` and `sidelineAssistantAssignments` are empty arrays.

E002: `POST /v1/me/deep-links/resolve` — Signed in — Auto-switch when the caller holds an allowed role; otherwise denial with no target data. Client loads no target data before success. (BE-25.)

**Errors for workspaces:** 401 `unauthenticated`; 409 `profile_required` when the caller has no profile; 404 `not_found` for cross-tenant or unknowable access; denial with no org payload.

### How each touched rule is kept

- **I:** permission helpers + RLS; two-org fixtures; League Admin is not a cross-org grant; workspaces never lists another user's clubs.
- **II:** workspaces fields are org identity, branding, roles, team names, badge counts. No medical, address, document or payment fields. API logs no response bodies with personal data.
- **IV:** no audit row is updated or deleted. League membership history stays.
- **XII:** no background-check table is added or opened. League Admin cannot read another club's compliance rows.

### Tests first (separate agent; each fails before the build)

pgTAP and API. Fixtures: at least two organizations; include a standalone org (`league_id` null) and two leagues where useful. Do not pin whole lists.

**Rewrite existing League Admin tests to expect denial.** The tests-first agent updates files that currently expect a League Admin to read a league, including at least: pgTAP `075_league_invites.sql`, `076_league_isolation.sql`, `077_league_scope_guards.sql`, `110_no_second_step.sql`; API `league-isolation.test.ts`, `league-admin.test.ts`, `no-second-step.test.ts`, and any other file whose League Admin assertion still expects a successful league read. Isolation files that already expect a League Admin to see nothing of club data stay as denial tests. Invite-accept tests expect league invite accept to fail.

**pgTAP**

- Helpers: signatures, `prosecdef`, `search_path = ''`, grants; `is_league_admin_for_org` false for member-club org, other league, independent org.
- League permission helpers return empty / false for an active League Admin. `my_admin_area_league_ids` still returns a club admin's league through org admin area.
- League Admin can SELECT their own `league_membership` row and cannot SELECT another adult's league membership through `league_admins.read`.
- `has_team_role`: true for active coach on own team; false after assignment end, membership end, archived team, archived season, other org's team, wrong role key.
- Cross-tenant: League Admin of league A, League Admin of league B, org admin A, coach A, Team Mom A (once 136 seeds `team_manager`), parent A, registrar, treasurer, outsider, `anon`. Each persona × league tables and a sample of club tables (season, membership, child, fees): League Admin gets 0 league-area rows / no write. Registrar and treasurer get no usable staff access.
- League Admin who is also org admin of club A: club A access remains; league routes still deny; club B still denied.
- League invite accept/lookup/decline refuse.
- Catalog guards still pass. RLS remains enabled and not FORCE. No `needs_mfa` checks return.

**API**

- Unauthenticated `GET /v1/me/workspaces` → 401.
- Signed in, no profile → 409 `profile_required`.
- Until BE-2, `branding.derived` is `null` and the other branding keys from 136 are present.
- Each allowed role: parent, org_admin, coach, team_manager — list contains only held roles; badge keys present.
- Multi-org user: two orgs, different roles; list has both; org B resource path as org A user → 404 `not_found`; no data from the other org in the list.
- League Admin denied: league-only user and dual-role user requesting League Admin; `/v1/admin/leagues`, `/v1/admin/leagues/:leagueId`, activity, listing → 403 `forbidden` when the caller is a League Admin of that league; other-league or unknown id → 404 `not_found`. Finance, refunds, settings, children's records denied. Workspaces `leagues` is `[]`. `GET /v1/me` `leagueCount` is 0.
- Registrar and treasurer: no usable staff access; treasurer cannot use this list as a login.
- Cross-organization resource access → 404 `not_found`.
- Same-tenant requested view role not held → 403 `forbidden`, no target payload.
- Headers `X-Org-Id` / `X-Active-Role` ignored.
- Ended assignment: team disappears from `teamAssignments` and coach routes deny.
- `entitlements` and `sidelineAssistantAssignments` are `[]`.

### Security-review checklist

- [ ] League permission helpers fail closed; league-area policies do not grant League Admin access.
- [ ] Own `league_membership` SELECT does not open league-area reads or other members' rows.
- [ ] `SECURITY DEFINER` functions have `search_path = ''`; `anon` cannot execute them.
- [ ] No `authz.is_org_admin` or `_mfa` helpers reintroduced. No `needs_mfa` gates.
- [ ] RLS enabled, not FORCE, matching the repo.
- [ ] Workspaces definer read, if any, cannot be used to list another adult's orgs or roles.
- [ ] No `X-Org-Id` / `X-Active-Role` trust.
- [ ] 404 responses contain no child, team or foreign-org data. 403 `forbidden` is used only for same-tenant role denials.
- [ ] Role check happens before target reads (deep-link rule).
- [ ] Dual-role League Admin cannot escalate by requesting League Admin.
- [ ] Independent club (`league_id` null) stays invisible to every League Admin.
- [ ] League invite accept is closed.
- [ ] Registrar and treasurer cannot use staff access during the pilot.
- [ ] Logs and errors contain no tokens, emails, phones or child fields.
- [ ] No service-role SQL. No PostgREST.
- [ ] `platform_staff` read does not grant club data.
- [ ] Existing audit append-only triggers unchanged.

### scripts/verify plan

- This brief-only pull request: `scripts/verify --quick` (docs/specs only).
- After approval, tests first, then build: `scripts/verify --quick` during work.
- Full lane done: one full `scripts/verify` (Docker; phone flows need a simulator). `VERIFY_E2E=0` is not green. Report which tier ran.
- pgTAP: `scripts/db test` via verify. API: new `workspaces.test.ts` and league-denial cases, `// areas:` line 1; map new files in `e2e/selection/areas.ts`.

### Rollout

1. Owner approves this brief.
2. Spec 136 (BE-1) merges first. BE-3 does not wait on BE-2; `derived` stays `null` until BE-2 lands.
3. Tests-first agent writes pgTAP + API tests and rewrites existing League Admin tests to expect denial; they fail.
4. Builder adds migration, contracts (`forbidden` + workspaces), route, league denial, registrar/treasurer off, league invite accept closed.
5. Security review, then full `scripts/verify`.
6. Owner merges. Owner applies the migration to staging through the normal process. This agent does not touch remote databases.
7. League Admin membership rows remain for a later post-pilot migration. Do not auto-enable League Admin.
8. WEB-2 / MOB-2 consume `GET /v1/me/workspaces` after this lands.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written (brief-only pull request; no application code, no migration)
- [x] Tech Lead resolutions written in (Dec 29, 2026); resolved flags removed
- [x] Remaining flags resolved (Dec 29, 2026): no BE-2 wait (`derived: null`), BE-25 deferred, migration number at implementation, profile gate kept, `isPlatformOwner` from active `platform_staff` owner row
- [x] CORS for Next.js web origins noted as a conditional open question, not in scope

### Changed after approval

### Deferred

- BE-25 deep-link resolve route.
- Post-pilot League Admin (BE-15).
- Treasurer after Juder Q29.
- CORS for web origins, only if Juder confirms Next.js.
