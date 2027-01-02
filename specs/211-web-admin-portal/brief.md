# 211 — Web admin portal: registration setup (pilot)

**Lane:** full — sign-in, Org Admin access, registration setup (seasons, divisions, fees, questions, waivers, opening sign-ups).

**Card:** #111  
**Depends on:** spec **144** (web scaffold) and spec **169** (API CORS) merged on `main`; spec **136** (org foundation) merged; spec **185** merged to `main` before build PR 3 (contact email and open/close); spec **139** merged before shipping division cap refusal UX.  
**[WEB PORTAL]**  
**Approval:** Card #111 approved by the product owner 2027-01-01; brief approval by the CTO on this PR.

## What and why

Club admins set up registration in the browser; parents register on the phone (ADR 0035). Card #111 delivers the signed-in Org Admin web shell on the spec 144 foundation (`apps/web`) and the first real feature slice: end-to-end registration setup for one season (season, divisions with caps, fee, sign-up form and custom questions, waivers, club contact email, open and close sign-ups). Tabs and toolbars follow the approved portal mockups (Latest Mockups). Every slide-out panel uses the Volunteers drawer pattern (`apps/web/src/ui/Drawer.tsx`, `psd-*` in `primitives.css`).

## Done when

- A1. A signed-in adult with `staff.manage` on a club lands in the Org Admin portal shell: top toolbar and full side tab bar per the approved portal mockups (Latest Mockups), using existing primitives (`AppFrame`, `Drawer`, `PageHead`, tokens 1.5). Tabs without a built feature show a real “not available yet” empty state (reuse `EmptyState`); no placeholder numbers or fake rows.
- A2. **Registration setup (pilot):** for a chosen club and season, the web reproduces the admin setup the phone already drives against `apps/api`: create or edit a season; add and edit divisions including `placeLimit`; set the season fee; configure sign-up questions; attach waivers (upload PDF, assign per kind, equipment amount when applicable); set club contact email; open, close, and set close date on sign-ups. Success and errors match the API (including `edit_conflict`, `club_contact_email_required` after spec 185).
- A3. **Permissions:** only Org Admins (`staff.manage` on that club) use the portal. Coach, Team Manager (`team_manager`), Team Mom (`team_mom`), and Parent callers are refused by the API and see `apps/web/src/app/denied` (or equivalent gate) without child or roster data. Admin of club A gets `404 not_found` on club B’s URLs; the web does not reveal club B.
- A4. **API usage:** every write uses `Authorization: Bearer <Supabase access token>` via `@sm/api-client`. Bodies and responses match `packages/contracts` (no invented fields). Routes that will require `Idempotency-Key` after spec **185** (`PUT …/contact-email`) send it in the pilot once 185 is merged.
- A5. **Tests:** web Vitest for gate helpers and error mapping; Playwright — Org Admin completes season registration setup against a running API; Coach denied; second club denied. New API routes from the gap table get integration tests.
- A6. `scripts/verify --quick` passes; `e2e/selection/areas.ts` maps every new file under `apps/web`.

## Out of scope

Other tab features (overview widgets, teams table, coaches, schedules, announcements, volunteers management, finance, add-ons beyond registration, org settings beyond contact email in this slice), checkout (**102a**), waitlist (**184**), club extras (**160**), moving the phone app to `@sm/api-client`, Render deploy, and changing `WEB_ORIGINS` on staging (no change needed unless the portal is served from a different origin; if so, a product owner or CTO deploy step per `docs/staging.md`).

## What changes

- **Data:** none in spec 211 (see Build gate and API gaps for dependent specs).
- **API:** reuse existing admin routes (below); no new Hono routes in 211 unless the gap table still has open rows at build time.
- **Screens (new in `apps/web`):** Org Admin shell (toolbar + side nav labels/icons aligned with mockups and `apps/web/src/ui/icons.tsx`); club chooser from `GET /v1/admin/orgs`; season list from `OrgDetail.seasons`; registration-setup flows and drawers; “not available yet” stubs for other tabs. Reuse `AppFrame`, `Drawer`, `Modal`, `Stepper`, `EmptyState`, `ErrorState`, `Toast`, `button`, token CSS — no new shared package components unless the approved brief names one.
- **CORS:** browser calls require spec **169** (`WEB_ORIGINS` on the API). The staging portal origin is already set (2026-12-30): no change is needed unless the portal is served from a different origin, in which case the product owner or CTO updates `WEB_ORIGINS` in Render. This brief does not change hosted env.

### Portal shell (spec 144 extension)

Extend `apps/web/src/components/AppFrame.tsx` and `Shell.tsx`: signed-in Org Admin layout per mockups; sign-in and code-entry screens follow approved set 33 (Web Portal Sign-in rev 1); Supabase OTP flow unchanged. Gate: `GET /v1/me` then `GET /v1/admin/orgs`; only orgs where `permissions` includes `staff.manage` enter the portal. For the pilot the portal gate is `staff.manage`: Office Staff (spec 007) who hold only `registrations.manage` are kept out of the web portal even though the API would allow their registration-setup calls. This is a deliberate pilot limit, to revisit after the pilot. Deep link to `/orgs/:orgId/...` loads that org only when listed; otherwise denied or not found per mockup pattern.

Side nav tabs (labels and order per approved portal mockups (Latest Mockups); icons from `icons.tsx`): Overview, Seasons, Registrations, Teams, Coaches, Schedules, Announcements, Volunteers, Finance, Add-ons, Settings. Pilot implements **Seasons** / registration-setup paths only; others render “not available yet”.

Tab labels and order are provisional, taken from `icons.tsx`. Frontend confirms them against the approved portal mockups (Latest Mockups) before PR 1 and notes any differences in that PR.

### API by screen (prefix `/v1`; header `Authorization: Bearer <token>` on all)

**Club context**

| Action | Method and path | Body | Response (success) | Permission gate |
| --- | --- | --- | --- | --- |
| List clubs I can administer | `GET /admin/orgs` | — | `{ "orgs": OrgSummary[] }` — `OrgSummary`: `id`, `name`, `league` `{ id, name } \| null`, `permissions` `PermissionKey[]` | `authz.my_admin_area_org_ids()` |
| Club detail + season list | `GET /admin/orgs/:orgId` | — | `OrgDetail` — includes `seasons` `SeasonsSummary` (`today`, `items` `SeasonCard[]`, `archivedCount`) | `requireAdminArea` |

**Season**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Archived seasons | `GET /admin/orgs/:orgId/seasons/archived` | — | `ArchivedSeasonsResponse` | `season_setup.read` |
| Copy sources | `GET /admin/orgs/:orgId/seasons/copy-sources` | — | `CopySourcesResponse` | `season_setup.read` |
| Create season | `POST /admin/orgs/:orgId/seasons` | `SeasonCreateRequest`: `id` (uuid), `name`, `sport`, `startDate`, `endDate`, `ageAsOf`, `copyFromSeasonId` \| null, `copyTeams` (bool) | `SeasonDetail` (201; 200 if replayed same `id`) | `season_setup.manage` |
| Season detail | `GET /admin/orgs/:orgId/seasons/:seasonId` | — | `SeasonDetail` (includes `divisions[]`, `registration` `SeasonRegistration` \| null, `version`, `can`) | `season_setup.read` |
| Update season | `PATCH /admin/orgs/:orgId/seasons/:seasonId` | `SeasonUpdateRequest`: partial fields + `expectedVersion` | `SeasonDetail` | `season_setup.manage` |

**Divisions (spec 139 caps via existing PATCH)**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Add division | `POST /admin/orgs/:orgId/seasons/:seasonId/divisions` | `DivisionCreateRequest`: `id`, `name`, `basis`, `rangeFrom`, `rangeTo`, `weightLimitLb` \| null, optional `placeLimit` | `SeasonDetail` | `season_setup.manage` |
| Update division | `PATCH /admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId` | `DivisionUpdateRequest`: optional fields + `expectedVersion`; include `placeLimit` (int 1–999 or null) | `SeasonDetail`; after **139**: `409` `division_capacity_below_usage` when lowering below `placesHeld` | `season_setup.manage` |
| Remove division | `POST /admin/orgs/:orgId/seasons/:seasonId/divisions/:divisionId/remove` | `VersionRequest` `{ expectedVersion }` | `SeasonDetail` | `season_setup.manage` |

**Fee (spec 013)**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Read fee | `GET /admin/orgs/:orgId/seasons/:seasonId/fees` | — | `SeasonFees` (`fee`, `stripe`, `counts`, `hasPayments`, `can`) | `fees.read` |
| Set fee amount | `POST /admin/orgs/:orgId/seasons/:seasonId/fees/amount` | `SetFeeRequest`: `expectedVersion` \| null, `amountCents` \| null (cents, min 100 max 200000) | `SeasonFees` | `fees.manage` |

**Sign-up questions (spec 047)**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Read questions | `GET /admin/orgs/:orgId/seasons/:seasonId/questions` | — | `SeasonQuestions`: `seasonName`, `sport`, `version`, `items` (`SWITCHED_ITEMS` keys) | `registrations.manage` |
| Save questions | `PUT /admin/orgs/:orgId/seasons/:seasonId/questions` | `SetSeasonQuestionsRequest`: `expectedVersion`, `items` | `SeasonQuestions` | `registrations.manage` |

**Waivers (spec 049)** — one PDF per kind; families type one name per waiver at sign-up (admin does not set typed names).

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Upload PDF | `POST /admin/orgs/:orgId/waiver-files` | Raw `application/pdf` body; header `x-file-name` URI-encoded filename | `{ "fileId": uuid }` 201 | `registrations.manage` |
| Open PDF | `GET /admin/orgs/:orgId/waiver-files/:fileId` | — | PDF bytes | `registrations.manage` |
| List season waivers | `GET /admin/orgs/:orgId/seasons/:seasonId/waivers` | — | `SeasonWaivers` (`seasonName`, `waivers[]` `SeasonWaiver`) | `registrations.manage` |
| Set waiver for kind | `PUT /admin/orgs/:orgId/seasons/:seasonId/waivers/:kind` | `SetSeasonWaiverRequest`: `expectedVersion`, `fileId`, `childSigns`, `amountCents` \| null | `SeasonWaivers` | `registrations.manage` |
| Remove waiver kind | `DELETE /admin/orgs/:orgId/seasons/:seasonId/waivers/:kind?expectedVersion=` | — | `SeasonWaivers` | `registrations.manage` |

**Club contact email (spec 185, branch `285-club-contact-email-build`)**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Read | `GET /admin/orgs/:orgId/contact-email` | — | `{ "contactEmail": string \| null }` | `staff.manage` else 404 |
| Write | `PUT /admin/orgs/:orgId/contact-email` | `{ "contactEmail": string }` | `{ "contactEmail": string }` | `staff.manage`; header `Idempotency-Key` required after 185 |

**Registration window**

| Action | Method and path | Body | Response | Gate |
| --- | --- | --- | --- | --- |
| Open sign-ups | `POST /admin/orgs/:orgId/seasons/:seasonId/registration/open` | `OpenRegistrationRequest`: `expectedVersion` \| null, `closeDate` \| null | `SeasonDetail` | `registrations.manage`; after **185** 422 `club_contact_email_required` if email null |
| Close sign-ups | `POST /admin/orgs/:orgId/seasons/:seasonId/registration/close` | `WindowVersionRequest` | `SeasonDetail` | `registrations.manage` |
| Set close date | `POST /admin/orgs/:orgId/seasons/:seasonId/registration/close-date` | `RegistrationCloseDateRequest`: `expectedVersion`, `closeDate` \| null | `SeasonDetail` | `registrations.manage` |

Wrong org, missing permission, or unknown id: `404 not_found` on admin routes (`requirePermission` / `requireAdminArea`). Unauthenticated: `401`. Version mismatch: `409 edit_conflict` with envelope from `ApiErrorSchema`. CORS is not auth (spec **169**).

### API gaps

| need | new endpoint or change | proposed method and path | needs a migration (yes/no) | owning spec |
| --- | --- | --- | --- | --- |
| Club contact email read/write | **New** routes | `GET` and `PUT /v1/admin/orgs/:orgId/contact-email` | yes (`contact_email` on `app.organization`) | **185** (`285-club-contact-email-build`) |
| Refuse open sign-ups without contact email | **Change** `app.open_registration` + open route | existing `POST …/registration/open` → 422 `club_contact_email_required` | yes (same migration as above) | **185** |
| Refuse `placeLimit` below current usage | **Change** `app.update_division` + existing PATCH | existing `PATCH …/divisions/:divisionId` → 409 `division_capacity_below_usage` | no (SQL only) | **139** |
| Org Admin club switcher with roles (optional) | **New** workspaces route | `GET /v1/me/workspaces` | yes (`app.my_workspaces()`) | **137** |

No gap for season list, season detail, fees, questions, waivers, or registration open/close beyond rows above. There is **no** list-all-waiver-files route today; the pilot uploads PDFs via `POST …/waiver-files` and assigns `fileId` on `PUT …/waivers/:kind`, same as the phone.

### Build gate

| Spec | On `main` at `047cbb9`? | Must merge before build? | Why |
| --- | --- | --- | --- |
| **144** web scaffold | yes (`apps/web`, sign-in, shell) | already satisfied | Portal extends this app |
| **169** CORS | yes (`apps/api/src/middleware/cors.ts`) | already satisfied | Browser bearer calls |
| **136** org foundation | yes (PR #93) | already satisfied | Orgs and seasons |
| **135** sign-in / roles | brief + phone work merged (PR #67); not a web dependency | no for web OTP | Web uses spec **144** sign-in, not 135 shells |
| **137** RLS / workspaces | brief only; **not** merged | no for pilot if using `GET /admin/orgs` | Needed only for workspaces-shaped club switcher (gap table) |
| **139** division capacity | brief only; **not** merged | yes before release if caps show 409 UX | PATCH works today; refusal code not in API yet |
| **185** club contact email | brief on `main`; **implementation not** on `main` (build on `285-club-contact-email-build`) | yes, merged to `main` before build PR 3 (contact email and open/close) | Open route and contact field |

**Migration for spec 211:** none. Any migration comes from **185** and/or **139** via their own builds.

### Tests

- **Web unit (Vitest):** portal gate (`staff.manage`), mapping `403`/`404` to denied vs error (`home-gate` patterns), no raw `/v1/` fetch (guardrails).
- **Playwright:** (1) Org Admin — create or pick season, division with cap, fee, questions, waiver upload+assign, contact email, open sign-ups; (2) Coach — cannot enter portal; (3) Org Admin A — `404` on club B route. Run against local API + Supabase stack.
- **API:** integration tests for any gap-row endpoint still open when 211 ships (expect **185** tests on that PR).

### Security review

Org Admin only: server enforces permissions on every route; the web does not trust a client role flag. Two-club isolation on all paths. No child PII in web logs or analytics. Waivers and registration list responses stay on admin-only routes. CORS allows the staging origin only; it does not grant access without a valid JWT. Contact email and waiver filenames are not logged.

### Pull requests (estimate)

**5 PRs**, split:

1. **Portal shell** — tab bar, toolbar, org gate, stubs, areas.ts, Vitest gate tests.
2. **Registration setup UI** — season, divisions, fee, questions, waivers (reuse API above).
3. **Contact email + open/close** — depends on **185** merged or stacked; Playwright happy path.
4. **Pilot hardening** — division cap 409 UX after **139**, Coach/second-club Playwright, brief work-log cleanup.
5. **Web sign-in redesign** — email, code-entry, and club chooser screens match approved set 33; Supabase OTP flow unchanged.

If **185** lands first, PR 3 shrinks to UI wiring only.

## Open questions

None.

---

## Work log

- [x] Brief for card #111. Card #111 approved by the product owner 2027-01-01; brief approved and merged by the product owner (web owner) 2027-01-01 (PR #112).
- [ ] Implementation
  - [x] PR 1: portal shell and access gate (PR #114)
  - [x] Shared shell polish: profile, registration-page badge, and service status card
  - [ ] PR 2: registration setup screens
  - [ ] PR 3: contact email and open/close (after 185)
  - [ ] PR 4: cap handling and denial tests (after 139)
  - [x] PR 5: web sign-in redesign (set 33)
- [x] `scripts/verify --quick` (PR 1)

### Changed after approval

- 2027-01-01, approved by the product owner for PR 1: the profile menu shows only Switch Organization and Sign out until those pages exist; the bell has no "View all notifications" link until a notifications page exists; refused users get a full-page "no access" card instead of the Action Queue drawer state; the drawer width is 448px to match the Volunteers drawer; A3's "404" is the API response, and the UI redirects a club A admin opening a club B link to "no access" without fetching club B.
- 2027-01-01, requested by the product owner (web owner): portal shell top bar, nav counts and sidebar cards match approved set 28-01.
- 2027-01-01, requested by the product owner (web owner): web sign-in and code-entry screens match approved set 33 (Web Portal Sign-in rev 1, approved 2027-01-01); Supabase OTP flow unchanged.
- 2027-01-02, product owner rule for PR 5: visual differences from the set 33 mockups are fixed to match pills, controls, icons, spacing, type and states. The only remaining difference is the approved 60-second resend cooldown; the mockups show 0:45 as an example.
- 2027-01-02, UX rev 1.1: the resend wait starts at 1:00; the club chooser marks the last-used club and the admin still picks a club; lockout copy offers an enabled Send a new code link; a new code replaces the old one. OTP calls stay unchanged.

### Deferred
