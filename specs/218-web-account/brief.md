# 218 — Web admin portal: My Profile, Notifications page and Help & Support (pilot)

**Lane:** quick — account pages from existing routes plus one static page.

**Card:** #121 (pilot web set approved by the product owner 2027-01-01)
**Depends on:** spec **211** PR 1 merged on `main`. Does not depend on 185, 137, 139, 168, 135 or 102a.
**[WEB PORTAL]**
**Approval:** pilot web set approved by the product owner (web owner) 2027-01-01; brief approval by the product owner on this brief's PR.

## What and why

The profile menu gains My Profile, and the bell gains a full Notifications page. Help & Support is a static page. Scope comes from the approved web mockups and the test portal.

**Agreed scope source:** My Profile and the Notifications page follow the test portal screens (`#/profile`, `#/notifications`) and the approved Web Portal Review 01 menus (profile menu and bell). The product owner agreed this on 2027-01-01.

**Mockups:** Web Portal Review 01 (rev 3): profile menu (`after` profile menu with My Profile, Switch Role, Notification Settings, Switch Organization, Help & Support, Sign Out) and bell (`after` bell with Mark all read, All / Unread, View all notifications). Review 07 parent My Profile page (layout reference only). Test portal routes `#/profile`, `#/notifications`, `#/help`.

## Done when

- A1. The profile menu shows My Profile and Help & Support, linking to the new pages; Switch Organization and Sign out stay.
- A2. My Profile shows the signed-in admin's name, email and phone, and saves first name, last name and phone.
- A3. The bell shows "View all notifications", which opens the Notifications page listing the admin's notices with All / Unread, Mark all read, and load more.
- A4. Opening a notice marks it read and opens its web page when one exists.
- A5. Help & Support shows static help content and the support contact support@getsideline360.com; the sidebar "Need help?" link uses the same address.
- A6. Only signed-in Org Admins (`staff.manage`) reach these pages inside the portal; other roles see "no access".
- A7. Loading, empty and error states are shown.

## Out of scope

Switch Role (137, 168, 135), Notification Settings, parent family profile, password change (sign-in uses an emailed code), support tickets.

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

Control counts: 38 rows; 27 pilot, 11 later (unchanged).

### Profile menu (Review 01)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Name, role, club | **pilot** | `GET /v1/me` (`apps/api/src/routes/me.ts`), `GET /v1/admin/orgs` |
| My Profile | **pilot** | link |
| Switch Role | **later** | depends on 137, 168 and 135 |
| Notification Settings | **later** | no web-readable preferences API |
| Switch Organization | **pilot** | already built |
| Help & Support | **pilot** | link |
| Sign Out | **pilot** | already built |

### My Profile (test portal `#/profile`)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Personal & Contact Information: Full Name | **pilot** | `PATCH /v1/me` (`firstName`, `lastName`) |
| Email | **pilot** (read-only) | `MeResponse.email` |
| Mobile Phone | **pilot** | `PATCH /v1/me` (`phone`) |
| Mailing Address | **later** | not on the account API |
| Emergency Contact Name / Phone | **later** | not on the account API |
| Edit, Cancel, Save Changes | **pilot** | `PATCH /v1/me` |
| Role | **pilot** (read-only) | `GET /v1/admin/orgs` permissions |
| Password / Sign-In Security, new password | **later** | web sign-in uses an emailed code; no password |
| Portal View switch | **later** | Switch Role, later |
| Notification Preferences on profile | **later** | Notification Settings, later |
| My Family & Kids, Registrations & Billing | **later** | parent scope |
| Saved toast, field errors, loading, error + Retry | **pilot** | states |

### Notifications page (Review 01 bell; test portal `#/notifications`)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Bell: Notifications, unread badge | **pilot** | already built; `GET /v1/notices` (`apps/api/src/routes/notices.ts`) |
| Bell: Mark all read | **pilot** | already built |
| Bell: All / Unread filter | **pilot** | already built |
| Bell: View all notifications | **pilot** | link to the page |
| Page list: icon, sentence, time, unread dot | **pilot** | `GET /v1/notices`; sentences from `apps/web/src/lib/notice-sentence.ts` |
| Pinned urgent notices | **pilot** | `NoticesResponse.pinned` |
| Page: All / Unread filter, Mark all read | **pilot** | client filter; mark each unread notice with `POST /v1/notices/:noticeId/read` |
| Open a notice marks it read | **pilot** | `POST /v1/notices/:noticeId/read`, `GET /v1/notices/:noticeId` |
| Notice link to its screen | **pilot** for built tabs; others open no link | `NoticeTarget`; child targets are not opened in the admin portal |
| Load more | **pilot** | `nextCursor` |
| Notification Settings button | **later** | Notification Settings, later |
| Announcement tag on a notice | **later** | no announcements |
| Empty, loading, error + Retry | **pilot** | states |

Notice text can include a child's first name (138 rule 24). It is shown only to the signed-in recipient and never put in a URL or log.

### Help & Support (test portal `#/help`)

| Control | Pilot / later | API or reason |
| --- | --- | --- |
| Title and subtitle | **pilot** | static |
| Common Questions list | **pilot** | static; content is a product-owner decision |
| Question answer expand | **pilot** | static |
| Contact line / support contact | **pilot** | support@getsideline360.com (`mailto:support@getsideline360.com`) |
| Sidebar "Need help? Contact Sideline360 Support" | **pilot** | `mailto:support@getsideline360.com` |
| Contact email of the club | **later** | club contact email is 211 PR 3, after 185 |

## Backend work for the CTO (not in this brief)

| Item | Needed | Pilot / later |
| --- | --- | --- |
| Mailing address and emergency contact on the account | fields on `PATCH /v1/me` | later |
| Sign-in security details | not needed while sign-in uses an emailed code | later |
| Mark all read in one call | optional `POST /v1/notices/read-all`; the web loops the existing read call meanwhile | pilot (optional) |

## Pull requests (estimate)

**3 PRs**, in order:
1. **My Profile** — profile menu entry and profile page.
2. **Notifications page** — View all link and page.
3. **Help & Support** — static page, after the product owner decides the help content.

## Open questions

- Help content: which questions and answers should the Help & Support page show?

## Tests

- **Unit (web Vitest):** response-to-view mapping, filter and search logic, error mapping (`edit_conflict`, `404`, network), and no raw `/v1/` fetch outside the shared client.
- **Playwright happy path:** Org Admin opens My Profile from the profile menu and saves a new phone, opens View all notifications and marks one read, and opens Help & Support; Help & Support and the sidebar "Need help?" link both use support@getsideline360.com.
- **Playwright denial:** a Coach (demo account `ray.dawson@example.com`) opening the route sees the no-access page and no child or roster data.
- **Playwright cross-club:** the Org Admin of club A (demo account `dana.whitfield@example.com`) opens a club B URL; club B data never loads.
- Demo data only: Oakridge Youth and the demo seed accounts.

---

## Work log

- [x] Brief written 2027-01-01.
- [ ] Implementation
  - [ ] PR 1: My Profile
  - [ ] PR 2: Notifications page
  - [ ] PR 3: Help & Support

### Changed after approval

- 2027-01-01, approved by the product owner: Help & Support and the sidebar "Need help?" link use support@getsideline360.com, and My Profile and the Notifications page follow the test portal screens and the approved Review 01 menus.

### Deferred

- Switch Role and Notification Settings; tracked in the web portal planning table.
