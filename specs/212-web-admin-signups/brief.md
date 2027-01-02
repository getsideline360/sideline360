# 212 — Web admin portal: admin sign-ups and season hub (pilot)

**Lane:** full — screens that show children's registration data.

**Card:** #115 (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 (portal shell and access gate, PR #114) merged on `main`. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

Club admins need to see who signed up for a season, open one sign-up, place it in a division or team, and manage the season list (archive, restore, clone). Registration setup itself is brief 211 PR 2. Scope comes from the approved web mockups and the test portal, which together show more than the mobile app.

**Mockups:** Web Portal Review 02 Registrations (rev 5): hub, row menu, details drawer, Sign-ups list (`after-08-signups`), sign-up details drawer (`after-09-signup-drawer`), states. Desktop Admin Seasons Hub 15 (screens 1–2). Test portal routes `#/registrations`, `#/seasons`, `#/seasons/:seasonId`.

## Done when

- A1. The Registrations tab lists the club's seasons as registration rows with status, sign-up count and actions, and opens the Sign-ups list for a season.
- A2. The Sign-ups list shows every active sign-up of the season with the pilot columns, search, and the pilot filter chips; a row opens the sign-up drawer.
- A3. The sign-up drawer shows the pilot fields, signed waivers and payment status, and lets the admin place or move the division and team, or remove the sign-up, with the API's conflict handling.
- A4. Seasons & Divisions shows active and archived seasons; archive, restore, delete (as the API allows) and clone into a new season work against the existing routes.
- A5. Manage Season shows season dates, registration window, divisions with counts, and links to setup, sign-ups and teams.
- A6. Only Org Admins (`staff.manage`) reach these screens; other roles see "no access"; club B data never loads for a club A admin.
- A7. Loading, empty, error and denied states match the Review 02 states sheet.
- A8. In the sign-up details drawer only, an Org Admin can deliberately open the sign-up's private details to see address, health and insurance, under the conditions below.

## Out of scope

Registration setup (211 PR 2), contact email and open/close (211 PR 3, after 185), cap refusal (211 PR 4, after 139), discount codes (102d), parent web registration, waitlist (off at launch), coaching applications, program ads and sponsorships registration pages.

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
- **Minimum fields:** show only the fields the screen needs and the API already returns for admins. Medical, health, insurance, doctor and address values are not shown in these pilot screens, except address, health and insurance in the sign-up details drawer behind the audited open action described below.
- **No child data in URLs or logs:** URLs carry only opaque ids (org, season, registration, team). No child name, birth date, phone or email in a query string, browser storage, console output or analytics. Request logs keep the 138 allowlist.
- **No exports:** no CSV, download or print of children's data in the pilot. 138 rule 17 allows exports only for club admins and only with the approved fields, and that field list is not settled.
- **Denial clears data:** a permission-denied page offers a way back, and previously loaded child data is cleared (138 rule 18).
- **Two clubs:** an admin of club A who opens a club B link sees "no access" and club B data is never fetched or shown.

## Controls

Control counts: 73 rows; 55 pilot, 20 later. A row that is partly pilot and partly later counts in both.

### Registrations hub (Review 02 hub and row menu; test portal `#/registrations`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Page title, subtitle, season label | both | **pilot** | `GET /v1/admin/orgs/:orgId` (`apps/api/src/routes/admin.ts`) |
| Season selector | both | **pilot** | existing shell season menu; `OrgDetail.seasons` |
| Status tabs Active / Closed / Archived with counts | both | **pilot** | `GET /v1/admin/orgs/:orgId/seasons/archived` (`seasons.ts`); `SeasonDetail.registration.state` |
| Search registrations | both | **pilot** | client filter on season names |
| "+ New Registration" | both | **later** | the API has one registration per season; new seasons start in the season hub |
| Row: registration name, type and dates | both | **pilot** | `GET /v1/admin/orgs/:orgId/seasons/:seasonId` (`seasons.ts`) |
| Row: status chip (Live, Draft, Closed) | both | **pilot** | `SeasonDetail.registration.state` |
| Row: sign-ups count link to Sign-ups list | mockup | **pilot** | `SeasonRegistration.registeredCount` |
| Row: revenue collected | both | **later** | finance scope; payment viewing is brief 214 |
| Row: Manage button | both | **pilot** | links to 211 setup screens |
| Row menu: View sign-ups | mockup | **pilot** | link |
| Row menu: Preview form, Copy public link | mockup | **pilot** | `SeasonRegistration.link` |
| Row menu: Clone | both | **pilot** | `POST /v1/admin/orgs/:orgId/seasons` with `copyFromSeasonId` (`seasons.ts`) |
| Row menu: Archive / Restore | both | **pilot** | `POST …/seasons/:seasonId/archive`, `…/restore` |
| Row menu: Delete… with confirmation | both | **pilot** | `POST …/seasons/:seasonId/delete` |
| Coaching Applications, Program Ads, Sponsorships rows | both | **later** | no registration pages per type in the API |
| Needs Review card, Open Action Queue | mockup | **later** | ads and sponsorship review has no API |
| Season totals card, View transactions | both | **later** | finance scope |
| Start next season: Clone | both | **pilot** | copy sources + create season |
| Registration Status Rules card | test portal | **later** | Review 02 replaces it with one helper line |
| Recent Registration Activity | test portal | **later** | activity belongs to Settings |
| Empty search, empty Closed/Archived, loading, error + Retry, permission denied | mockup states | **pilot** | states sheet |

### Sign-ups list (Review 02 `after-08-signups`)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Back link "Registrations hub" | **pilot** | link |
| Title, registration name, Live chip | **pilot** | season detail |
| Export CSV | **later** | 138 rule 17: approved export fields not settled |
| Manage setup | **pilot** | link to 211 setup |
| Chip All | **pilot** | `GET S/registrations` (`apps/api/src/routes/registrations.ts`) |
| Chip Docs pending | **later** | no eligibility-document data in the API |
| Chip Waiver missing | **pilot** | `GET S/waivers/signatures` (`waivers.ts`) |
| Chip Payment issue | **pilot** | `GET S/payments` (`fees.ts`): unpaid or refunded |
| Chip Waitlist | **later** | waitlist is off at launch |
| Chip Installments | **later** | installments (102b) are not built |
| Search athlete or guardian | **pilot** | client filter on `RegistrationRow.child` and `guardianNames` |
| Column Athlete (name, guardian) | **pilot** | `RegistrationRow` |
| Column Division | **pilot** | `divisions[].division` |
| Column Payment | **pilot** | join `GET S/payments` by registration id |
| Column Documents | **later** | no document data |
| Column Waivers | **pilot** | join `GET S/waivers/signatures` |
| Column Status | **pilot** | derived from the waiver and payment joins; "Needs a division" from `needsDivision` |
| Row View and row menu | **pilot** | opens the drawer |
| Pagination Previous / Next, "Showing n of m" | **pilot** | client paging of the full list |
| Empty, loading, error + Retry, denied | **pilot** | states sheet |

### Sign-up details drawer (Review 02 `after-09-signup-drawer`; Review 07 player detail)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Drawer header: name, status chip, division | **pilot** | `GET S/registrations/:registrationId` |
| Summary tiles: payment, documents, waivers | payment and waivers **pilot**; documents **later** | `GET S/payments/:registrationId`; `GET S/registrations/:registrationId/waivers`; no document data |
| Documents list with View / Remind | **later** | no document data; reminders have no API |
| Registration: program, division, guardian, submitted, team placement | **pilot** | `RegistrationDetail` |
| Signed waivers list, open signed PDF | **pilot** | `GET …/registrations/:registrationId/waivers`, `POST …/waivers/:kind/open` (`waivers.ts`); PDF opened in memory, never stored in the browser (138 rule 6) |
| Place or move division | **pilot** | `POST …/registrations/:registrationId/division` |
| Place, move or take off team | **pilot** | `POST …/registrations/:registrationId/team` |
| Remove sign-up with confirmation | **pilot** | `POST …/registrations/:registrationId/remove` |
| Shared sign-up answers, school, contacts | **pilot** | `RegistrationDetail.details` (limited admin view) |
| Private details: address, health and insurance (audited open action) | **pilot** | `POST /v1/admin/orgs/:orgId/seasons/:seasonId/registrations/:registrationId/private-details` (`apps/api/src/routes/details.ts:89`) |
| Private details: doctor | **later** | not part of this decision; the response includes `doctor`, which the web does not display |
| Close | **pilot** | drawer close |
| Message guardian | **later** | no admin-to-guardian message API |
| Open Player Profile | **pilot** | opens the Teams player drawer (brief 213) once built; hidden until then |

### Private details: audited open action (sign-up details drawer only)

On `origin/main` `784550d`, the existing audited route returns all three field groups. No backend change is needed for them.

| Field group | Route | Response field (`PrivateDetails`) |
| --- | --- | --- |
| Address | `POST /v1/admin/orgs/:orgId/seasons/:seasonId/registrations/:registrationId/private-details` — `apps/api/src/routes/details.ts:89` | `address` (`line1`, `line2`, `city`, `state`, `zip`) — `packages/contracts/src/api/details.ts:154`, `details.ts:21` |
| Health | same route, `apps/api/src/routes/details.ts:89` | `health` (`nothing`, `note`) — `packages/contracts/src/api/details.ts:155`, `details.ts:36` |
| Insurance | same route, `apps/api/src/routes/details.ts:89` | `insurance` (`company`, `policyNumber`) — `packages/contracts/src/api/details.ts:157`, `details.ts:42` |

- **Explicit open only:** the drawer does not show or fetch these fields when it first opens. Only the admin's open action calls the route, and only when `RegistrationDetail.can.openPrivate` is true (`packages/contracts/src/api/registrations.ts:316`).
- **Org Admin only:** the action is available only to an Org Admin of that club behind the `staff.manage` gate (138 principles I and II; rules 2, 5, 19, 29). The route and the database require `registration_details.read`, which migration 90 grants to `org_admin` (`supabase/migrations/20261222000090_90_child_details_commands.sql:581`, `:1214-1221`), and the registration must belong to that club.
- **Every open is logged:** `app.open_private_details` writes one `registration.private_opened` row to `audit.entry` on every successful open, before returning the values (`supabase/migrations/20261222000090_90_child_details_commands.sql:575-608`; `supabase/migrations/20261205000063_63_registration_commands.sql:35-53`). The web does not prefetch, cache or automatically retry this call, and reopening calls the route again.
- **Limited to what was shared:** show only values the response returns. A null value means the item was not shared or is not available. Respect `hidden` and never infer or restore a hidden address (138 principles I and II). Missing health data is not shown as medically clear (138 rule 27).
- **Limited admin view:** use only this admin route, never child routes (138 rule 29). Do not display `doctor`.
- **No bulk view, no list columns, no export:** no bulk opening, no filters or columns on these fields in any list, and no download or print (138 rule 17).
- **In memory only:** these values never go in URLs, browser storage, console output, logs or analytics (138 principle II; see also rule 6 on browser storage). Clear them when the drawer closes, when switching sign-up or club, and on denial (138 rule 18). Notifications must not reveal them (138 rule 24).
- **Errors:** show loading while opening; on `410 gone` or `404 not_found`, show that the details are not available, without values.

### Season hub and Manage Season (Desktop Admin Seasons Hub 15; test portal `#/seasons`, `#/seasons/:seasonId`)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Active & upcoming season cards: dates, registration window, divisions, teams | **pilot** | `OrgDetail.seasons`, `GET …/seasons/:seasonId` |
| Card: athletes, registrations live | **pilot** | `SeasonRegistration.registeredCount`, division `registeredCount` |
| Clone Past Season, + New Season | **pilot** | `GET …/seasons/copy-sources`, `POST …/seasons` |
| Card: Manage Season & Divisions | **pilot** | link |
| Card: Open Registrations / Launch Registration | **pilot** | link to 211 setup; opening itself is 211 PR 3 |
| Needs attention banner | **pilot** | division counts (`noTeamCount`) |
| Past / Archived Seasons table: Clone Season, View Archive, Restore, delete | **pilot** | `GET …/seasons/archived`, restore, delete |
| Manage Season: breadcrumb, status chip | **pilot** | season detail |
| Season start/end, registration opens/closes (read) | **pilot** | season detail; editing is 211 PR 2 |
| Sports chips, + Add Sport | **later** | a season has one sport in the API |
| Key Pre-Season & Season Dates, Add Date, announcements toggle | **later** | no key-dates data |
| Divisions & Caps table: division, teams, cap, fill | **pilot** | `SeasonDetail.divisions` (`placeLimit`, `placesHeld`) |
| Division fee column | **later** | the fee is per season and shown in 211 |
| Add Division, edit division | **pilot** | link to 211 PR 2 setup |
| Linked Registration Pages list | season registration **pilot**; other types **later** | one registration per season |
| Open Teams & Rosters | **pilot** | link to brief 213 |
| Save Changes, Clone Season, Archive, Restore, Delete | **pilot** | `PATCH …/seasons/:seasonId`, archive, restore, delete |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Payment status on each sign-up row | payment status in `RegistrationRow` (optional; the web join works) | pilot |
| Eligibility documents and "docs pending" | document list and status per registration | later |
| Registration pages per type, registration archive/clone/delete | registration records separate from seasons | later |
| Discount codes | 102d | later |
| Key pre-season dates | key dates per season | later |
| Multi-sport seasons | sports list per season | later |
| Clone options (volunteer templates, key dates) | clone settings | later |
| Admin-to-guardian message | message endpoint | later |

No backend work is needed for the private details: the audited route above returns address, health and insurance.

## Pull requests (estimate)

**2 PRs**, in order:
1. **Sign-ups list and detail** — Registrations hub (pilot rows), Sign-ups list, sign-up drawer with placement and the audited private-details open action.
2. **Season hub** — Seasons & Divisions list, archived seasons, clone, Manage Season.

## Open questions

None.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Registrations, opens the Sign-ups list, filters by Waiver missing, opens a sign-up, moves its division, then archives and restores a season.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- **Private details:** open as Org Admin shows address, health and insurance and writes one `registration.private_opened` audit row in `audit.entry`; a non-admin or a cross-club attempt shows nothing; the fields never appear in the URL, logs or list views.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: sign-ups list and detail
  - [ ] PR 2: season hub

### Changed after approval

- 2027-01-01, approved by the product owner: address, health and insurance move to pilot in the sign-up details drawer, only behind the existing audited open action and for Org Admins only.

### Deferred

- Items marked later above; tracked in the web portal planning table.
