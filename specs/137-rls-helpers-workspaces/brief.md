# 137 — Clubs and roles a person holds, with League Admin off for the pilot

**Lane:** full — who can read or change whose data (RLS, `authz`, roles). Card #37.

**Approval:** brief only. The owner approves this before any code, migration or test.

**Depends on:** spec **136** (`slug`, `app.org_branding`, `team_manager`). Readable on its own.

## What and why

A signed-in person can belong to more than one club and hold more than one role. The role switcher needs one list of the clubs and roles that person holds, with badge counts. This change adds `GET /v1/me/workspaces`, turns League Admin access off for the pilot, and turns Registrar and Treasurer off for the pilot. Organization comes from the path or the resource. The API does not read `X-Org-Id` or `X-Active-Role`. Access is the sum of what the adult holds.

## Done when

- A1. `GET /v1/me/workspaces` returns only the caller's organizations and the roles that caller holds. Keys are listed below. `slug` may be null. Ended memberships and `approval = 'declined'` organizations are omitted.
- A2. Badge counts follow the minimal rule in the plan. An organization count is the union across that person's roles, with no double count. Zero when nothing is unread.
- A3. Cross-organization isolation holds with two organizations. Team access stays on `authz.my_team_ids_with`, which already requires an active assignment, an active membership, and a non-archived team and season.
- A4. A League Admin, including one who also holds a club role, gets no league-area rows or writes. A league-area API call returns 403 `forbidden` only when the caller holds a membership in that league. Another league, an unknown id, or a caller with no membership in that league returns 404 `not_found`. `POST /v1/admin/leagues` has no league id and returns 403 `forbidden` for every caller. Club roles the same person holds still work. `GET /v1/me` returns `admin.leagueCount: 0`. Workspaces `leagues` is `[]`.
- A5. Workspaces lists Org Admin, Coach, Team Manager (`team_manager`) and parent family access. Registrar and Treasurer do not appear and grant no access.
- A6. Unauthenticated callers get 401. No profile gets 409 `profile_required`. Org A cannot read org B (404). An ended assignment grants nothing.
- A7. League invite lookup, accept and decline refuse for every caller. Starting a league, adding a league club, inviting a club admin from a league, changing a league listing, and league `approval_of` refuse for every caller. A League Admin may still read their own `league_membership` row.
- A8. `isPlatformOwner` is always `false`. Until derived branding exists, `branding.derived` is null. If the club has no branding row, `branding` is null.

## Out of scope

- Building the role-switcher screens. League screens change only as needed so a League Admin cannot open league-admin work.
- Public branding and branding edits (later ticket). Derived themes stay null until that ticket.
- Deep-link resolve. Family Profile routes. Entitlement tables. Sideline-assistant tables.
- Platform-owner access. That waits for a later ticket after the pilot.
- CORS, unless the owner later confirms Next.js for the web app.
- Applying migrations to a hosted database.

## What changes

- **Data:** one migration, next free number at implementation time, renumbered on rebase. Empty the league permission helpers. Retire Registrar and Treasurer and remove their permissions. Close league start and league-admin commands. Add `app.my_workspaces()`. RLS stays on and not forced. No new `authz` helper.
- **API:** `GET /v1/me/workspaces`. Spec 137 adds `forbidden` (403) to `packages/contracts`. Specs 138 and 139 reuse that code. League-area routes with a league id return 403 `forbidden` only when the caller holds a membership in that league, and 404 `not_found` otherwise. `POST /v1/admin/leagues` returns 403 `forbidden` for every caller.
- **Screens:** existing league pages, start-league, add-club, league listing, and the Admin league section must not offer league-admin work. Phone flow `admin-008b-us1-league-admin` and the demo league-admin persona are updated to expect denial. Standalone club start stays.

## Open questions

1. Conditional, not in scope: if the owner confirms Next.js for the web app, a later change may allow configured web origins to call the API. Do not build CORS in this ticket.

## Plan

**Approach.** Empty the league helpers so every policy and command that calls them fails closed. Keep existing permission helpers. Do not add a helper until something calls it. Do not check a role key in an access helper (ADR 0015). Workspaces is read through one definer function because branding tables are closed to the caller. The owner records the ADR 0033 change (league start and league-admin work wait until League Admin is turned back on) before the build. People who already started a league keep their league and membership rows, and after this change they see no league page; this ticket sends them no notice.

**League Admin off.** Replace these with empty or false bodies, same signatures: `authz.my_league_ids_with`, `my_league_ids_holding`, `has_league_permission`, `holds_league_permission`, `my_league_area_ids`. `authz.my_admin_area_league_ids` returns only leagues of orgs in `authz.my_admin_area_org_ids()`. `league_membership_select` still lets a person read their own row.

**ADR 0033 functions while League Admin is off.** These refusals apply to every caller, not only League Admins.

| Function | Pilot behaviour |
| :--- | :--- |
| `app.start_league` | Refuse for every caller. Do not create a league the starter cannot open. |
| `app.add_league_club` | Refuse for every caller. It already requires `league_clubs.manage`. |
| `app.invite_club_admin` | Refuse for every caller. Same permission. |
| `app.set_league_listing` | Refuse for every caller. Requires `league_listing.manage`. |
| `app.approval_of` for a league | Return no row for every caller. Club approval for a club admin stays. |
| `app.start_club` | Unchanged. Standalone club start does not use league helpers. |
| League invite lookup, accept, decline | Refuse. Existing membership rows stay. |

API, same 403-vs-404 rule as A4:
- `POST /v1/admin/leagues` has no league id and returns 403 `forbidden` for every caller.
- `POST /v1/admin/leagues/:leagueId/clubs`, league listing writes, league reads, and league invite accept return 403 `forbidden` only when the caller holds a membership in that league, and 404 `not_found` otherwise.

**Registrar and Treasurer off.** Both roles hold only `season_setup.read`. The migration calls `ops.retire_role` for `registrar` and `treasurer`, which blocks new invites and assignments, then calls `ops.define_role` for each with an empty permission list so the permission removal writes a `role.changed` audit entry. A plain delete of `role_permission` is not used. Membership rows stay. Permission helpers stay permission-based. Rewrite the tests that expect a working Registrar or Treasurer: pgTAP `072_office_access.sql` and `073_office_removal.sql`, the role pins in `024_role_invariants.sql`, the staff invite tests (`office-staff-invite.test.ts`, `staff-invite.test.ts`, and the app invite screens that offer those roles), and the demo data.

**Helpers added.** None. Nothing in the pilot calls a new helper. Not added: `has_team_role`, `is_league_admin_for_org`, `is_game_sideline_assistant`.

**Workspaces read.** `app.my_workspaces()` is `SECURITY DEFINER`, `search_path = ''`, granted to `authenticated`. It returns only the caller's organizations. `slug` is the club slug or null. If `app.org_branding` has no row, `branding` is null. If a row exists, return its stored fields and set `derived` to null until derived branding is built. Branding field names stay snake_case, as already specified for that object. Other workspaces keys stay camelCase.

**Workspaces keys.**

- Top: `isPlatformOwner` (always `false`), `leagues` (`[]`), `sidelineAssistantAssignments` (`[]`), `organizations`.
- Organization: `organizationId`, `slug` (string or null), `name`, `branding` (object or null), `roles`, `badgeCount`, `roleContexts`, `teamAssignments`, `entitlements` (`[]`).
- `branding` when present: `brand_primary_hex`, `brand_secondary_hex`, `logo_url`, `logo_dark_url`, `mark_url`, `mark_dark_url`, `theme_mode_default`, `version`, `updated_at`, `derived` (null for now).
- `roleContexts[]`: `role`, `contextLabel`, `badgeCount`.
- `teamAssignments[]`: `teamId`, `teamName`, `role`, `position`.
- `roles` values: `org_admin`, `coach`, `team_manager`, `parent`. Parent comes from an active guardianship and an active registration in that club.

**Badges.** Count only unread notices and unread chat the caller can already read. Parent: own family and teams. Coach and Team Manager: assigned teams. Org Admin: what that admin can already read in the club.

**Errors.** Use the A4 rule everywhere in this ticket. A league-area call returns 403 `forbidden` only when the caller holds a membership in that league; otherwise 404 `not_found`. `POST /v1/admin/leagues` returns 403 `forbidden` for every caller. Other cross-tenant or unknown access stays 404 `not_found`. This spec owns adding `forbidden` to contracts. Keep `not_admin` and `not_managing`.

**Rules kept.** I: permission helpers and RLS; two orgs. II: no child medical or document fields. IV: no audit row edited or deleted; role retire writes the existing operator audit. XII: no background-check report stored or opened.

**Tests first** (separate agent). Two organizations. Rewrite tests that expect a League Admin to open a league so they expect denial. Cover: league helpers empty; own membership row readable; start league refused; registrar and treasurer with no `season_setup.read`; workspaces keys, `isPlatformOwner` false, null slug, null branding, `derived` null; 401; 409; multi-org; 403 vs 404 as in A4; `forbidden` in contracts. No new `authz` helper is created. Name and update `072_office_access.sql`, `073_office_removal.sql`, the role pins in `024_role_invariants.sql`, the staff invite tests, and the demo data.

League screen work in this tests-first pass: league page, members, activity, add-clubs, club-invite, listing, start-league, and the Admin league section no longer offer league-admin work. Phone flows `admin-008b-us1-league-admin` and `admin-008b-us2-dual-role` expect denial. Component tests for those screens expect the permission-denied or hidden state.

**Verify.** This brief: `scripts/verify --quick`. After approval: tests first, then build, security review, one full `scripts/verify`.

**Rollout.** Owner approves. Spec 136 merges first. Owner records the ADR 0033 amendment. Tests first. Build. Owner merges and applies the migration.

---

## Work log

- [x] Brief written and revised for card #37 / spec 137
- [x] Review on PR #41 addressed (Dec 29, 2026)
- [x] `isPlatformOwner` is always false in this spec
- [x] Second review on PR #41 addressed (Dec 29, 2026)

### Deferred

- Deep-link resolve.
- League Admin after the pilot.
- A true `isPlatformOwner`, after the pilot.
- CORS, only if the owner confirms Next.js.
