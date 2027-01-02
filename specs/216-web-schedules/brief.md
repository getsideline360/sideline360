# 216 — Web admin portal: Schedules & Venues, schedule and events (pilot)

**Lane:** full — schedule writes that notify families.

**Card:** to be added by Sideline360 BM (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

Club admins see the season schedule, open an event, and add, edit, cancel or delete games and practices. Shared venues come later. Scope comes from the approved web mockups and the test portal.

**Mockups:** Desktop Admin Schedules 19 (screens 1–3: schedule list, event drawer, add event drawer). Test portal route `#/schedules`.

## Done when

- A1. Schedules & Venues lists the season's events grouped by date, with type, division and team filters, and loads more pages.
- A2. The event drawer shows the event details, change history and the actions the API allows (`can.edit`, `can.cancel`, `can.delete`).
- A3. Add Event creates one game or practice, or repeating practices after a preview; Edit, Reschedule, Cancel (with reason) and Delete work with conflict handling.
- A4. Only Org Admins (`staff.manage`) reach the screen; other roles see "no access"; club B data never loads for a club A admin.
- A5. Loading, empty, error and denied states are shown.

## Out of scope

Shared venues and venue addresses (138 rule 26), calendar month view, CSV import, volunteer slots, Sideline Assistant, arrival-time assignment by coaches, family notifications settings.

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

### Schedule list (Desktop 19 screen 1; test portal `#/schedules`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Title, subtitle, season label | both | **pilot** | `GET S/schedule` (`apps/api/src/routes/schedules.ts`) |
| Import CSV | both | **later** | no import API |
| + Add Event | both | **pilot** | `POST S/teams/:teamId/events` |
| Type tabs: All Events, Games, Practices | both | **pilot** | client filter on `kind` |
| Type tab: League Dates | both | **later** | events belong to a team; no league-wide event kind |
| Division filter, Team filter | both | **pilot** | `SeasonScheduleQuery.divisionId`, `teamId`; filter lists from `SeasonSchedule.divisions` |
| Dates filter: Full Season, show past | Desktop 19 | **pilot** | `past=true` |
| List / Calendar / Venues view switch | test portal | List **pilot**; Calendar and Venues **later** | calendar can follow later; venues have no API |
| Legend (home, away, practice, league date) | Desktop 19 | **pilot** | `kind`, `homeAway` |
| Date group headers, pre-season note | Desktop 19 | **pilot** | `date` |
| Event row: title, team, opponent, home/away, location, time | both | **pilot** | `SeasonScheduleRow` |
| Event row: arrival time chip | both | **pilot** | `arriveTime` |
| Event row: field confirmed, location confirmed, posted to families | both | **later** | no confirmation status in the API |
| Event row: volunteer counts | Desktop 19 | **later** | volunteers have no API |
| Cancelled chip and reason | API | **pilot** | `cancelled` |
| Changed chip | API | **pilot** | `changed.was` |
| Counts: to come, cancelled, past | API | **pilot** | `SeasonSchedule.counts` |
| Load more / pagination | API | **pilot** | `nextCursor` |
| Empty, loading, error + Retry, denied | states | **pilot** | states |

### Event drawer (Desktop 19 screen 2; test portal event drawer)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Header: event title, date, time, home/away chip | **pilot** | `GET S/teams/:teamId/events/:eventId` (`schedules.ts`) |
| Edit, Reschedule | **pilot** | `PATCH S/teams/:teamId/events/:eventId` |
| Cancel Event with reason | **pilot** | `POST …/events/:eventId/cancel` |
| Delete Event with confirmation | **pilot** | `POST …/events/:eventId/delete` |
| Tabs Details / Arrival Times / Volunteers / Sideline Assistant / Notifications | Details **pilot**; others **later** | volunteers and assistant have no API; arrival editing by coaches is not admin scope |
| Details: team, opponent, home/away, kickoff, location, division | **pilot** | `EventDetail` |
| Coach assigned arrival times | arrival time **pilot**; coach and staff arrival **later** | `event.arriveTime` |
| Field & Map, Open Map | location text **pilot**; map **later** | free-text `location`; no venue addresses |
| Home Game Volunteers | **later** | volunteers have no API |
| Sideline Assistant | **later** | no API |
| Notify Families, Send Update | **later** | the API sends schedule notices itself; no manual send |
| Change history | **pilot** | `EventDetail.history` |
| Going / not going answers | **pilot** | `GET S/teams/:teamId/events/:eventId/answers` (counts only) |
| Close | **pilot** | drawer |

### Add / Edit Event drawer (Desktop 19 screen 3; test portal)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Event Type: Game, Practice | **pilot** | `AddEventsRequest.kind`; options from `GET S/teams/:teamId/event-form` |
| Event Type: League Date | **later** | no league-wide event kind |
| Apply To: A Team | **pilot** | team path |
| Apply To: Whole Division, League-Wide | **later** | events are per team |
| Team, Division | **pilot** | team list from season detail |
| Title | **later** | no title field; the event is named by kind and opponent |
| Date, Start Time | **pilot** | `date`, `startTime` |
| End Time / Duration | **pilot** | `endTime` |
| Coach Assigned Arrival Time | **pilot** | `arriveTime` |
| Opponent | **pilot** | `opponent` (games) |
| Location / Field | **pilot** | free-text `location`; recent locations from `EventForm.locations` |
| Venue picker with saved venues and addresses | **later** | shared venues later |
| Home / Away | **pilot** | `homeAway` |
| Notes | **pilot** | `notes` |
| Repeat Weekly, preview | **pilot** | `repeat`; `POST S/teams/:teamId/events/preview` |
| Notify Families toggle | **later** | no toggle in the API |
| Cancel, Save, Save & Notify | Save and Cancel **pilot**; Save & Notify **later** | create and edit routes |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Shared venues with addresses | venues table and routes (138 rule 26) | later |
| League-wide dates not tied to a team | league date events | later |
| Field and location confirmation status | confirmation fields on events | later |

## Pull requests (estimate)

**1 PR:** schedule list, event drawer, add/edit/cancel/delete.

## Open questions

- None that block the pilot.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Schedules & Venues, filters by team, adds a practice, opens it, edits its time, and cancels it with a reason.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: schedule list, event drawer and event form

### Changed after approval

### Deferred

- Shared venues, calendar view and CSV import; tracked in the web portal planning table.
