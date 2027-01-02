# 217 — Web admin portal: basic Overview dashboard (pilot)

**Lane:** quick — read-only dashboard from existing routes.

**Card:** to be added by Sideline360 BM (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Links to briefs 212, 213, 214 and 216 once those merge; until then a link to an unbuilt tab is hidden. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

The Overview is the Org Admin's landing page. The basic pilot version shows real counts and lists from existing routes and links to the built tabs. Widgets that need data the API lacks stay later. Scope comes from the approved web mockups and the test portal.

**Mockups:** Web Portal Review 01 Nav Shell & Overview (rev 3): Admin Overview, scoreboard states. Desktop Overview by Role 13 (Admin). Test portal route `#/overview`.

## Done when

- A1. Overview shows the pilot KPI cards with real values for the chosen season: registered athletes, sign-ups needing a division or team, payment counts.
- A2. Overview shows the season's registration status with a link to sign-ups, and the upcoming schedule with a link to Schedules.
- A3. Every number comes from the API; no placeholder numbers or fake rows.
- A4. Only Org Admins (`staff.manage`) reach the screen; other roles see "no access"; club B data never loads for a club A admin.
- A5. Loading, empty, error and denied states match Review 01.

## Out of scope

Live scoreboard, Action Required queue, coach compliance, volunteer slots, add-ons, announcements, Coach, Team Mom and Parent overviews, dark-mode review beyond existing tokens.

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

### Admin Overview (Review 01 Admin Overview; Desktop 13; test portal `#/overview`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Title, season label | all | **pilot** | `GET /v1/admin/orgs/:orgId` (`apps/api/src/routes/admin.ts`) |
| + Post Announcement | all | **later** | no announcements API |
| Game-time live scoreboard, Live Sync | all | **later** | no scoreboard API |
| KPI Registered Athletes | all | **pilot** | `GET S/registrations` total (`registrations.ts`) |
| KPI Net Registration Payouts | all | **later** | no payout totals API |
| KPI Coach Compliance | all | **later** | no clearance data |
| KPI Open Home-Game Volunteer Slots | all | **later** | volunteers have no API |
| KPI Needs a division / no team | API | **pilot** | `SeasonRegistration.needsDivisionCount`, `SeasonRegistrationsResponse.noTeamTotal` |
| KPI Payments: paid, unpaid, refunded counts | API | **pilot** | `GET S/payments` summary (`fees.ts`); links to brief 214 |
| Action Required card, Review buttons, View all, Open queue, Action Queue drawer | all | **later** | queue items are clearance, ads and sponsors, which have no API |
| Active Registrations Hub card, Manage links, Open hub | all | season registration **pilot**; other types **later** | `GET S/seasons/:seasonId` registration state; link to brief 212 |
| Upcoming Org Schedule, View calendar | all | **pilot** | `GET S/schedule` and `GET S/schedule/summary` (`schedules.ts`); link to brief 216 |
| Add-Ons card, Open Add-Ons | all | **later** | no add-ons API |
| Recent activity list | API | **pilot** | `GET /v1/admin/orgs/:orgId/activity` (`admin.ts`); items name actions, not child details |
| Staff summary (teams without a coach) | API | **pilot** | `OrgDetail.staff` |
| Loading, empty season, error + Retry, denied | Review 01 states | **pilot** | states |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Live scoreboard | live game data | later |
| Action queue | compliance, ads and sponsor review items | later |
| Net payouts | payout totals | later |
| Volunteer slots | open slot counts | later |
| Add-on status | add-on catalog and status | later |

## Pull requests (estimate)

**1 PR:** basic Overview.

## Open questions

- None that block the pilot.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Overview and sees registered athletes, sign-ups needing placement, payment counts, the registration status and upcoming events, and follows a link to Sign-ups.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: basic Overview

### Changed after approval

### Deferred

- Remaining widgets; tracked in the web portal planning table.
