# 213 — Web admin portal: Teams & Rosters (pilot)

**Lane:** full — screens that show children's roster data.

**Card:** to be added by Sideline360 BM (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Brief **212** sign-up drawer links here ("Open Player Profile"). Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

Club admins create teams, see each team's roster, place signed-up players on teams, and open a player. Scope comes from the approved web mockups and the test portal.

**Mockups:** Web Portal Review 03 Teams & People: admin Teams & Rosters, team roster drawer, player drawer, states. Desktop Admin Teams & Rosters 17 (screens 1–3: list, team dock, Sign-Ups player placement drawer). Test portal route `#/teams`.

## Done when

- A1. Teams & Rosters lists the season's teams grouped by division, with division filter chips, search, roster counts and staff names.
- A2. Create Team, Edit Team, Archive, Restore and Delete team work against the existing team routes, with conflict handling.
- A3. The team drawer shows the roster, staff and upcoming schedule of one team.
- A4. The Sign-Ups view lists players with no team; the placement drawer assigns a player to a team in the player's division.
- A5. The player drawer shows the pilot player fields and allows moving the player to another team or off the team.
- A6. Only Org Admins (`staff.manage`) reach these screens; other roles see "no access"; club B data never loads for a club A admin.
- A7. Loading, empty, error and denied states match the Review 03 states sheet.
- A8. Add Player on a roster adds unassigned players of that division.

## Out of scope

Coach and Team Mom roster views, medical forms and physical status, evaluation notes, exports, family account view, jersey numbers, volunteer slots, clearance.

## Portal rules (every PR)

- Match the approved mockups in layout, spacing, type and component states (tokens 1.5, `docs/design.md`). The test portal is a scope source only; do not copy its code.
- Every drawer is the Volunteers drawer pattern: `apps/web/src/ui/Drawer.tsx`, right slide-out, eyebrow + title + close, scrolling body, footer actions, 448px.
- Each PR includes a screenshot of each built screen beside its mockup, plus a differences list with a reason for each difference.
- Each PR ticks its own line in the Work log below.
- Each PR runs `scripts/checks/pr-brief-required.sh` locally before sending a SHA, and `scripts/verify --quick`.
- Web-only: `apps/web` plus `e2e` (and `e2e/selection/areas.ts`). No change to `apps/api`, `packages`, `supabase/migrations` or `apps/mobile`. If a pilot control turns out to need such a change, stop and report it; do not work around it.

## Children's data (spec 138)

- **Who may see child fields:** only an Org Admin of that club, through the existing admin routes. The portal gate is `staff.manage` (`apps/web/src/lib/portal-gate.ts`), so Coach, Team Manager, Office Staff with only `registrations.manage`, and Parent never reach these screens (138 rules 15, 18, 29).
- **Limited admin views:** Org Admin reads children only through the limited admin views, never through child routes, which answer 404 to every non-guardian (138 rule 29).
- **Minimum fields:** show only the fields the screen needs and the API already returns for admins. Medical, health, insurance, doctor and address values are not shown in these pilot screens.
- **No child data in URLs or logs:** URLs carry only opaque ids (org, season, registration, team). No child name, birth date, phone or email in a query string, browser storage, console output or analytics. Request logs keep the 138 allowlist.
- **No exports:** no CSV, download or print of children's data in the pilot. 138 rule 17 allows exports only for club admins and only with the approved fields, and that field list is not settled.
- **Denial clears data:** a permission-denied page offers a way back, and previously loaded child data is cleared (138 rule 18).
- **Two clubs:** an admin of club A who opens a club B link sees "no access" and club B data is never fetched or shown.

## Controls

### Teams list (Review 03 admin Teams & Rosters; Desktop 17 screen 1; test portal `#/teams`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Title, subtitle, season label | both | **pilot** | `GET /v1/admin/orgs/:orgId/seasons/:seasonId` (`apps/api/src/routes/seasons.ts`) |
| Search teams, coaches, athletes | Review 03, test portal | **pilot** | client filter; athlete search over `GET S/registrations` (`registrations.ts`) |
| Export CSV | Review 03, test portal | **later** | 138 rule 17: approved export fields not settled |
| + Create Team | all | **pilot** | `POST S/divisions/:divisionId/teams` (`teams.ts`) |
| Sign-Ups (n) button | Desktop 17 | **pilot** | `SeasonRegistrationsResponse.noTeamTotal` |
| Tabs Teams / Sign-Ups (or All Players) | all | **pilot** | `GET S/registrations` |
| Division filter chips with counts, Unassigned chip | all | **pilot** | `SeasonDetail.divisions` |
| Banner "n sign-ups awaiting team placement", Place athletes | Review 03, test portal | **pilot** | `noTeamTotal` |
| Team row: name, division chip | all | **pilot** | `Division.teams` |
| Team row: roster fill bar | all | count **pilot**; cap **later** | `Team.playerCount`; teams have no roster cap field |
| Team row: medical forms | Review 03 | **later** | no medical status on roster data; sensitive |
| Team row: coaching staff and clearance | all | staff names **pilot**; clearance **later** | `Team.staff`; clearance has no API |
| Team row: Team Mom | all | **pilot** | `Team.staff` |
| View Roster | Review 03 | **pilot** | opens team drawer |
| Row menu: Edit Team, Manage Staff, View Schedule, Archive/Delete | test portal | **pilot** | team routes; staff link to brief 215 |
| Division dropdown | Desktop 17 | **pilot** | same as chips |
| Empty (no teams), empty search, loading, error + Retry, denied | Review 03 states | **pilot** | states sheet |

### Create / Edit Team drawer

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Team name | **pilot** | `TeamCreateRequest.name`, `TeamUpdateRequest.name` |
| Division | **pilot** | path division on create; `TeamUpdateRequest.divisionId` |
| Roster cap | **later** | no cap field on teams |
| Head coach, Team Mom pickers | **later** | staff assignment is brief 215 |
| Save, Cancel | **pilot** | `POST S/divisions/:divisionId/teams`, `PATCH S/teams/:teamId` |
| Archive, Restore, Delete with confirmation | **pilot** | `POST S/teams/:teamId/archive`, `/restore`, `/delete` |

### Team drawer (Review 03 team roster drawer; Desktop 17 screen 2)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Header: team name, division, head coach, roster count | both | **pilot** | `GET S/divisions/:divisionId/roster` (`rosters.ts`), `Team.staff` |
| Tabs Roster / Staff / Schedule | both | **pilot** | roster; `Team.staff`; `GET S/teams/:teamId/schedule` (`schedules.ts`) |
| Tabs Overview / Volunteers | Desktop 17 | **later** | volunteers have no API; overview repeats roster fill |
| Roster fill and percent | Review 03 | count **pilot**; percent **later** | no team cap |
| Medical forms count | Review 03 | **later** | no medical status |
| Player row: name, guardian, medical chip | Review 03 | name **pilot**; guardian and medical **later** | `RosterPlayer` has no guardian or medical field |
| Move on a player row | Desktop 17 | **pilot** | `POST S/registrations/:registrationId/team` (`registrations.ts`) |
| Export CSV in roster | Desktop 17 | **later** | 138 rule 17 |
| Staff tab: staff list, Assign Staff | both | list **pilot**; assign **later** | brief 215 owns assignment |
| Schedule tab: upcoming events, Open Full Schedule | both | **pilot** | team schedule; link to brief 216 |
| Upcoming Team Schedule, Home Game Volunteers | Desktop 17 | schedule **pilot**; volunteers **later** | volunteers have no API |
| Add Player | both | **pilot** | `POST S/teams/:teamId/players` (`rosters.ts`) |
| Add Event | Desktop 17 | **pilot** | link to brief 216 add event |
| Close, Open full roster | Review 03 | **pilot** | drawer |

### Sign-Ups placement and player drawer (Desktop 17 screen 3; Review 03 player drawer)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Unassigned list: name, grade, pending chip, Unassigned chip | name and grade **pilot**; pending chip **later** | `GET S/registrations`; pending chip is document or physical status |
| Grade / division filter | **pilot** | divisions |
| Search unassigned athletes | **pilot** | client filter |
| Place on Team select, eligible teams with spots | team select **pilot**; spots **later** | `RegistrationDetail.teamChoices`; no team cap |
| Assign to Team | **pilot** | `POST S/registrations/:registrationId/team` |
| Athlete Details: grade, date of birth | grade and age **pilot**; birth date **later** | `RosterPlayer.ageOnAsOf`; birth date is kept off the pilot to show minimum fields |
| Height / weight, jersey size, experience, evaluation notes | **later** | not in admin roster data |
| Sport | **pilot** | season sport |
| Parent / guardian and emergency contact | guardian name, phone, email **pilot**; emergency contact **later** | `RegistrationDetail.guardians`; emergency contacts are family data |
| Medical, waivers and payment status | payment and waivers **pilot**; medical **later** | `GET S/payments/:registrationId` (`fees.ts`); `GET S/registrations/:registrationId/waivers` (`waivers.ts`) |
| Documents and signed waivers | waivers **pilot**; documents **later** | `GET S/registrations/:registrationId/waivers` |
| Family link "View family" | **later** | family account view is parent scope |
| Jersey number, position(s) | **later** | not in the API |
| Edit player | **later** | admins do not edit child records (138 rule 29) |
| Message family | **later** | no message API |
| Close | **pilot** | drawer |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Team roster cap | cap field on teams, for roster fill and spots | later |
| Medical / physical status on roster rows | status per registration for admins | later |
| Guardian name on roster rows | guardian names in `RosterPlayer` (optional; the web can join registrations) | pilot |
| Jersey number and position | fields per registration | later |
| Approved export field list | 138 rule 17 decision | later |

## Pull requests (estimate)

**2 PRs**, in order:
1. **Teams** — teams list, filters, search, Create/Edit Team drawer, archive/restore/delete.
2. **Rosters and player drawer** — team drawer, Sign-Ups placement, Add Player, player drawer.

## Open questions

- None that block the pilot.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Teams & Rosters, creates a team, opens its roster, places an unassigned sign-up on it, and moves that player to another team.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: teams list and team drawers
  - [ ] PR 2: rosters, Sign-Ups placement and player drawer

### Changed after approval

### Deferred

- Items marked later above; tracked in the web portal planning table.
