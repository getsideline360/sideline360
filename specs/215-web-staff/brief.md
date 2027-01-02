# 215 — Web admin portal: Coaches & Compliance, staff (pilot)

**Lane:** full — staff roles and invites.

**Card:** to be added by Sideline360 BM (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

Club admins see the club's coaches and staff, invite new staff, assign them to teams, and remove them. Clearance (background checks, certifications), applications and document review come later. Scope comes from the approved web mockups and the test portal.

**Mockups:** Desktop Admin Coaches 18 (screens 1–2: Coaches & Staff, coach drawer). Web Portal Review 07 Safety & Settings (rev 4): Coaches & Compliance empty state and states. Test portal route `#/coaches`.

## Done when

- A1. Coaches & Compliance lists staff and open invites for the chosen season, with role and team filters.
- A2. Invite coach opens a drawer (name, email, role, team, position) and shows the invite link to share; Resend and Revoke work on open invites.
- A3. The person drawer shows roles and team assignments, and allows assigning to a team, changing head/assistant, removing from a team, and removing from staff, with confirmations and conflict handling.
- A4. Only Org Admins (`staff.manage`) reach the screen; other roles see "no access"; club B data never loads for a club A admin (138 rule 15).
- A5. Loading, empty ("No coaches or staff yet"), error and denied states match Review 07.

## Out of scope

Manual clearance, background checks, certifications, coaching applications, document review, staff compliance documents, exports, messaging staff.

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

### Staff list (Desktop 18 screen 1; Review 07; test portal `#/coaches`)

| Control | Source | Pilot / later | API or reason |
| --- | --- | --- | --- |
| Title, subtitle, season label | all | **pilot** | `GET /v1/admin/orgs/:orgId/staff?seasonId=` (`apps/api/src/routes/staff.ts`) |
| Export | all | **later** | 138 rule 17: approved export fields not settled |
| + Invite Coach | all | **pilot** | `POST /v1/admin/orgs/:orgId/invites` (`admin.ts`) |
| Tabs Coaches / Applications | Desktop 18, test portal | Coaches **pilot**; Applications **later** | no applications API |
| Tab Document review | Review 07 | **later** | clearance and documents later |
| Role chips: All Roles, Head Coach, Assistant Coach, Team Mom | Desktop 18, test portal | **pilot** | `StaffPerson.memberships`, `assignments.roleKey` |
| Team filter | all | **pilot** | `assignments.teamId` |
| Compliance filter, pending summary, Show only pending | all | **later** | no clearance data |
| Row: name, role chip | all | **pilot** | `StaffPerson` |
| Row: background check and certification chips, reminder | all | **later** | no clearance data |
| Row: team and division | Desktop 18 | **pilot** | `StaffAssignment` |
| Open invites rows: Resend Invite, Revoke | test portal | **pilot** | `POST /v1/admin/invites/:inviteId/reshare`, `/revoke` (`admin.ts`) |
| Staff limits line | API | **pilot** | `StaffPage.limits` |
| Empty, loading, error + Retry, denied | Review 07 states | **pilot** | states sheet |

### Invite drawer

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Name, email | **pilot** | `AdminInviteCreateRequest` |
| Role, team, position | **pilot** | `roleKey`, `teamId`, `position`; roles from `GET /v1/roles` (`staff.ts`) |
| Send Invite, invite link and share message | **pilot** | `AdminInviteCreateResponse.inviteUrl`, `shareMessage` |
| Cancel | **pilot** | drawer |

### Person drawer (Desktop 18 screen 2; test portal)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Header: name, role, approved chip | name and role **pilot**; approved chip **later** | `GET /v1/admin/orgs/:orgId/people/:adultId` (`staff.ts`); approved chip is clearance |
| Message, Send Cert Reminder | **later** | no message API; certification later |
| Edit Assignment | **pilot** | assign, position, remove routes |
| Tabs Overview / Compliance / Application / Documents / Schedule | Overview **pilot**; others **later** | clearance, applications and documents later; schedule is brief 216 |
| Contact info: email, phone, preferred contact, approved on | **later** | not returned by the staff person route |
| Assigned Team & Role, Add Team, Open Team | **pilot** | `StaffMember.seasons[].assignments`; `POST S/teams/:teamId/staff` |
| Change head / assistant | **pilot** | `POST S/teams/:teamId/staff/:assignmentId/position` |
| Remove from team | **pilot** | `POST S/teams/:teamId/staff/:assignmentId/remove` |
| Remove as role, Remove from staff | **pilot** | `POST /v1/admin/orgs/:orgId/memberships/:membershipId/remove-from-staff`, `POST /v1/admin/orgs/:orgId/people/:adultId/remove-from-staff` |
| Compliance, application, documents sections | **later** | clearance later |
| Upcoming Team Schedule | **later** | brief 216 |
| Close | **pilot** | drawer |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Clearance status | background check and certification marks (138 rule 21, clearance ticket) | later |
| Coaching applications | applications list and review | later |
| Staff contact email and phone | contact fields on the staff person route | later |
| Certification records | certification upload and dates | later |

## Pull requests (estimate)

**1 PR:** staff list, invite drawer, person drawer with assignment and removal.

## Open questions

- None that block the pilot.

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens Coaches & Compliance, invites a coach to a team, opens the invite link panel, assigns an existing staff member to a team, and removes them from that team.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: staff list, invites and person drawer

### Changed after approval

### Deferred

- Clearance, applications and document review; tracked in the web portal planning table.
