# 135 — Children's-data access rules: BE-31 foundation

**Lane:** full — who can read or change whose data, children's personal and sensitive data, and append-only audit (`docs/rules.md` risky areas; principles I, II, IV, XII).

**Status:** brief only. Nothing is built. The owner (Juder Stidham) approves this brief before any helper, policy, migration or test is written. Tests, when approved, are written first by a separate agent.

**Ticket:** BE-31 foundation (pilot). Related tickets: BE-16 (rule 29), BE-3 (rule 30), BE-32 (rule 21), BE-30 (rule 23). Parallel briefs on this numbering: spec **133** is BE-1, spec **134** is BE-3. Spec **132** is the migration-101 drift fix. Spec **136** is BE-34.

**Card:** none. `scripts/board check` and `scripts/board list` both answered that this account cannot see the board. The pull request uses `Card: #TBD`.

**Tech Lead (2026-12-29):** where the blueprint and the repo disagree, the repo wins. This brief follows that. Family consent uses the existing `app.consent_event` table (schema 3.21). There is no `app.notification_preference` table.

## What and why

The Chargers pilot requires all 30 children's-data access rules, proved in the database and on the API. This brief is only the foundation: shared policy helpers, a two-club fixture, and a role matrix the later tickets reuse. It covers rule 29 on today's family routes, rule 30 for League Admin on children's records, rule 21 as a BE-32-ready contract, and cross-tenant denial on every children's-data table that already exists in the migrations.

Hiding a control in the app does not complete a rule. A rule is done only when pgTAP and an API test both pass on the commit under test.

## Principles touched (confirmed from `docs/rules.md`)

| Principle | Why this change touches it | How the plan keeps it |
|---|---|---|
| **I. Tenant Isolation** | Every children's-data table needs RLS that calls shared `authz` functions. A persona × table matrix must prove org A cannot read or change org B's rows. | Helpers stay in `authz`, `STABLE SECURITY DEFINER`, `search_path = ''`. Policies call the existing permission helpers. The new matrix uses two clubs. Child rows have no `organization_id` (ADR 0002); club access is the recorded registration grant (ADR 0016). Cross-tenant checks go through guardianship plus that grant. |
| **II. Data Minimization and the Sensitivity Split** | Family Profile, medical, address, documents, birth dates and background-check status are sensitive. Coaches and volunteers cannot read those tables unless a spec names the need. Personal data must not appear in logs. | Rule 29 keeps Family Profile on the linked guardians. Coach emergency reads stay on the existing audited opening (048). Team Mom, League Admin and other parents get negative tests. Logs keep the existing allowlist. |
| **IV. Append-Only Audit** | Rule 21 requires each manual clearance set or revoke to be logged. Guardianship and eligibility changes already write audit rows. | Clearance tests, once BE-32 lands, assert one audit row per set and per revoke, with actor and time, and no report contents. Application roles still cannot update or delete audit rows. |
| **XII. Background Checks Stored as Status Only** | Rule 21 is the pilot clearance rule. The product stores status, provider reference and dates, never the report. | The BE-32-ready cells read status only. No test fixture stores a report body. Yardstik stays out of this foundation. |

Also in view, and named so the later build does not miss them: **V** (linked guardians, managing-guardian limits, address hiding), **VII** (consent is the adult's own record), **III** and **IX** (documents and signed URLs, once BE-7 exists). This foundation adds no new personal field.

## Goal

After approval and the later build of this foundation:

1. Shared helpers exist for the checks rules 29, 30 and 21 need, and the API calls the same permission helpers RLS uses.
2. A two-club fixture and a role matrix can run in pgTAP and in API integration tests.
3. Rule 29 holds on the routes that exist today, and the same cells are ready for BE-16's Family Profile routes.
4. A League Admin, including one who also holds another role and asks as League Admin, is denied children's records (rule 30). Full League Admin shut-off of every league route is spec **134** (BE-3); this foundation tests the children's-data half and reuses that brief's helpers once they land.
5. Rule 21 cells are written and marked **BE-32-ready**: they fail closed until `app.background_check` and `app.coach_clearance` exist, then prove only that club's Org Admin can set or revoke a mark, and that each change is logged.
6. Every existing children's-data table listed below has a cross-tenant denial cell for each role in the matrix.

## Non-goals

- No application code, migration or test in this pull request.
- Not the full BE-31 close-out. Rules whose enforcing tickets have not landed stay **BE-xx-ready**.
- Not BE-16's new Family Profile, pagination or notification endpoints, except the access cells those routes must pass.
- Not BE-3's workspace list, not BE-32's clearance tables, not BE-30's direct-message tables.
- Not Yardstik (BE-8), not the Owner Portal, not waitlist shipping (BE-33).
- Not a change to `docs/rules.md` or any ADR.
- No hosted database writes, no real family data, no secrets in fixtures.
- No new tables named `org_child_private`, `org_emergency_contact` or `notification_preference`. Family data stays on the `child_*` tables that exist. Family consent stays on `app.consent_event`.

## Done when

- A1. The owner has approved this brief. Until then the branch contains only `specs/135-child-data-access/brief.md`.
- A2. After approval, a separate agent writes the tests in the matrix below first, and those tests fail on the missing helpers.
- A3. Rule 29: a linked guardian can read and edit the permitted family fields. Coach, Team Mom, an unlinked parent and a parent whose link ended each fail a read and an edit with 404 `not_found` when the child is not theirs to know. Org Admin on the Family Profile route receives 403 `forbidden`. Org Admin never edits another adult's `app.consent_event` row, on any consent or profile route.
- A4. Rule 30: League Admin receives no children's-data rows and 403 `forbidden` on the matching API reads, including a League Admin who also holds a parent or club role and explicitly requests League Admin. A League Admin request for another club's child stays 404 `not_found`.
- A5. Rule 21, once BE-32's tables exist: only that club's Org Admin can set or revoke a background-check mark and a certification mark; each of the four actions writes an audit row; Coach, Team Mom, League Admin, Parent and the other club's Org Admin are denied.
- A6. Cross-tenant: for every table in the children's-data list, each matrix role in club A reads zero of club B's rows and cannot write them. The API answer is 404 `not_found`.
- A7. All 30 rules appear in the status list, each marked covered now, BE-xx-ready, or skipped with `TODO(Juder Qn)` when an open registration question blocks it.
- A8. The security-review checklist is filled in the later implementation pull request. `scripts/verify` (full) is the pass for that build. This brief pull request changes only the brief.
- A9. After pgTAP has run on the local stack, live RLS is checked read-only: policies and grants on the children's-data tables match the migrations. No hosted write.

## Out of scope

- Screens, mobile offline copies, and the permission-denied page itself (rule 18's page is a client ticket; the API denial is BE-16).
- Creating `team_manager`, branding tables, or `app.platform_staff` (spec **133**, BE-1). This brief uses `team_manager` as the Team Mom role key once that seed lands.
- Disabling every League Admin league route (spec **134**, BE-3).
- Manual clearance commands E114–E116 (BE-32).
- Direct-message tables (BE-30).
- Eligibility-document storage and signed URLs (BE-7), except the checklist item that the later review must cover them.
- Treasurer membership migration (blueprint question 29). Pilot rule: Treasurer login is off.

## What changes (when built, after approval)

- **Data:** no new children's-data table in this foundation. Helpers only, plus test fixtures. Family Profile reads and writes the existing `app.child`, `app.child_sensitive`, `app.child_address`, `app.child_contact`, `app.child_health`, `app.child_doctor`, `app.child_insurance`, `app.child_school` and `app.adult_private` tables. Family consent is the existing `app.consent_event` (migration 05; schema 3.21). No `app.notification_preference` table is created. BE-32 later adds `app.background_check`, `app.coach_clearance` and `app.coach_practice_activation`.
- **API:** `forbidden` is added to `packages/contracts` for the same-tenant role denials named below. Existing cross-tenant and unknowable-resource answers stay 404 `not_found`. New BE-16 routes, when they land, join the same matrix.
- **Screens:** none.

## Error answers

The repo wins over the blueprint's blanket 403.

| Case | API answer | Why |
|---|---|---|
| Cross-tenant access, or a resource the caller must not learn exists | 404 `not_found` | Today's read gates in `apps/api/src/db/queries/authz.ts` hide existence. Keep that. |
| Same-tenant role denial that the UI shows as permission-denied | 403 `forbidden` | Add `forbidden` to `packages/contracts`. Use it only for these cases: Org Admin on Family Profile (rule 29); a non-admin on Settings; League Admin during the pilot. |
| Existing 403 codes | unchanged | `not_managing` and `not_admin` stay. |

A denial body contains no child field.

## Today's surface (from the repo, 2026-12-29)

These facts are from migrations and `apps/api`, not from a hosted database.

- The API runs each request as `authenticated`. RLS decides the rows. Writes go through `app.*` commands.
- `packages/contracts/src/errors.ts` has `not_found` (404), `not_managing` (403) and `not_admin` (403). It has no `forbidden` code yet.
- Access checks name a permission (ADR 0015). Live helpers include `authz.has_permission`, `authz.holds_permission`, `authz.my_org_ids_with`, `authz.my_org_ids_holding`, `authz.my_team_ids_with`, `authz.is_active_guardian` and `authz.is_managing_guardian`. Migration 46 dropped `authz.is_org_admin` and `authz.is_org_admin_mfa`. This foundation does not restore them.
- Tables use `ENABLE ROW LEVEL SECURITY`. The migrations do not `FORCE` RLS. This foundation keeps that.
- Family routes that exist: `GET /v1/children`, `GET|PATCH /v1/children/:childId`, `GET|PUT /v1/children/:childId/details`, `GET /v1/family/events`, `GET /v1/family/needs-you`, guardian invite and removal routes, `POST /v1/consent`, `GET /v1/notices`. `POST /v1/consent` writes `app.consent_event` for the caller only. `consent_event_select` lets an adult read only their own rows (`adult_id = authz.current_adult_id()`). Blueprint Family Profile routes (`GET|PATCH /v1/orgs/:orgId/family`) are **not** in the repo. Until they land, Family Profile means the existing child and details routes. E008, if added later, still reads and writes `app.consent_event`, not a preference table.
- Roles in migrations today: `org_admin`, `coach`, `registrar`, `treasurer`, `league_admin`. Team Mom is `team_manager`, seeded in spec **133**. Pilot staff roles are Org Admin, Coach and Team Mom. Registrar is off. Treasurer login is off. League Admin is off.
- League Admin helpers live in migration 59 (`authz.my_league_ids_with` and the rest). They still grant league reads. Rule 30 requires them to grant no League Admin access during the pilot.
- Signed waivers live in Postgres (`app.waiver_file.bytes`), not in a Storage bucket. There is no `eligibility-docs` bucket in the migrations. Coach emergency details are `POST /v1/emergency/details` and `POST /v1/emergency/openings`.
- Request logs already allow only `requestId`, `method`, route pattern, `status`, `durationMs`, `adultId` and `error.code` (`apps/api/test/unit/log-redaction.test.ts`).

## Children's-data tables in the migrations

Enumerated from `supabase/migrations/*.sql` (`create table`). A table is on this list when it holds a child's personal or sensitive data, a guardianship or invite for a child, a club's copy of a child's registration, or a payment or notice tied to that registration. Club setup tables (`season`, `team`, `waiver_file`, `season_questions`) are not on the list; the persona matrix still covers them under principle I.

Family Profile data is these real tables. The blueprint names `org_child_private`, `org_emergency_contact` and `notification_preference` are not used. Family consent is `app.consent_event`.

| Table | Migration | What it holds |
|---|---|---|
| `app.child` | 03 | Child's name. No `organization_id`. |
| `app.child_sensitive` | 03 | Date of birth. |
| `app.guardianship` | 04 | Who is linked to the child, and who is managing. |
| `app.guardian_invite` | 04 | Pending guardian invite for a child. |
| `app.guardian_invite_contact` | 04 | Invite contact. Managing guardian only. |
| `app.adult_private` | 03 | Guardian phone. Rule 29 reads it with Family Profile. |
| `app.child_address` | 89 | Home address. |
| `app.child_contact` | 89 | Emergency contacts. |
| `app.child_health` | 89 | Health note. |
| `app.child_doctor` | 89 | Doctor name and phone. |
| `app.child_insurance` | 89 | Insurance company and policy number. |
| `app.child_school` | 89 | School and district. |
| `app.address_restriction` | 89 | Court-order hide of an address from one guardian. |
| `app.registration_answers` | 89 | Season answers, including sizes, height and weight. |
| `app.season_registration` | 62 | The child's registration with a club. This row is the club's grant (ADR 0016). |
| `app.team_spot` | 65 | The child's place on a team. |
| `app.waitlist_entry` | 96 | The child's place on a season waitlist. |
| `app.waiver_signature` | 93 | Signed waiver, typed names, signer email. |
| `app.emergency_copy` | 92 | Which coach was sent which registration's emergency details. |
| `app.emergency_opening` | 92 | Each opening of those details. |
| `app.card_payment` | 77 | Card payment for a registration. |
| `app.fee_mark` | 77 | Cash or cheque mark for a registration. |
| `app.notice` | 05 | Notice that may name a child (`child_id`, `params`). |
| `app.consent_event` | 05 | The adult's own consent, per channel and purpose. Schema 3.21 keeps this table. Rule 29: only that adult reads or writes it. Org Admin never edits another adult's consent. |
| `audit.entry_sensitive` | 06 | Sensitive audit payload. No application role reads it. |

`app.waiver_opening` records that an adult opened a club PDF. It is not a child's record. Cross-tenant tests still prove club B cannot read club A's waiver files through the admin routes.

Tables later tickets create, and that join this list then: `app.eligibility_document`, `app.background_check`, `app.coach_clearance`, `app.direct_thread`, `app.direct_message`.

## All 30 BE-31 rules

Status is for **this foundation**, not a claim that the pilot rule is already enforced.

| Rule | Required access rule | Status |
|---|---|---|
| 1 | A coach sees only athletes currently on their own team, even when a sibling is on another team. | BE-20-ready |
| 2 | Team Mom never receives medical information, documents, signed waivers or coach notes. | BE-20-ready. Team Mom is `team_manager` from spec **133**. Document portion: `TODO(Juder Q12)`. Waiver portion can be tested on `app.waiver_signature` once the Team Mom persona exists. |
| 3 | Team Mom's family view lists only athletes on her own team. | BE-20-ready |
| 4 | Family payments and balances are visible only to club admins and the family itself; coaches and Team Mom never receive them. | BE-19-ready. Cross-tenant denial on `app.card_payment` and `app.fee_mark` is covered now. |
| 5 | A parent can open only children linked to that parent. No role can open another child's medical or insurance details by changing the address. | **Covered now** on existing child and details routes. Document portion: BE-7-ready and `TODO(Juder Q12)`. |
| 6 | Children's documents and staff certificates are stored privately on the server and are never bundled into web code or saved in the browser. | BE-7-ready. `TODO(Juder Q12)`. |
| 7 | Parents and Team Mom never see play counts. | BE-12-ready |
| 8 | Only a team's coach or a club admin can assign a Sideline Assistant or open coach-only pages. | BE-12-ready |
| 9 | A parent sees attendance only for their own children. | BE-21-ready |
| 10 | A parent can answer RSVPs only for their own linked children. | BE-21-ready |
| 11 | Only the designated scorekeeper changes the quarter, and only authorized game staff change the score or record check-ins. | BE-12-ready |
| 12 | A coach or Team Mom can open a Volunteers drawer only for their own team. | BE-11-ready |
| 13 | Coaches view volunteer spots and cannot create, edit or assign them. Parents claim or cancel only their own spots. | BE-11-ready |
| 14 | Only club admins can open club finances, payouts, refunds, billing and add-on purchases. | BE-19-ready |
| 15 | Only club admins can open club settings, manage users and roles, or view other staff members' background checks and compliance records. | BE-17-ready. A non-admin on Settings is 403 `forbidden`. Background-check portion is BE-32-ready with rule 21. |
| 16 | Each staff member sees and changes only their own compliance record. | BE-32-ready |
| 17 | Exports are limited to club admins and include only the approved fields. | BE-20-ready |
| 18 | Every role sees a permission-denied page with a way back, and previously loaded child data is cleared. | BE-16-ready for the API denial. The page itself is a client ticket. Same-tenant role denials named above use 403 `forbidden`. |
| 19 | Roles and team access come from the signed-in account. Changing the address or finishing onboarding cannot grant a role. | BE-3-ready (spec **134**) and BE-17-ready |
| 20 | A Treasurer only receives the payment-link email and cannot be invited as an admin or sign in. | BE-17-ready. Pilot decision: Treasurer login is off. |
| 21 | No staff member appears cleared without a recorded, valid result. Only that club's Org Admin can manually record or revoke a coach's background check and certification; each action logs the date and the admin. | **BE-32-ready.** Harness cells are specified now. |
| 22 | Parents receive only announcements addressed to them. Drafts, schedules and read lists stay with authorized senders. | BE-10-ready |
| 23 | A user can read only their own direct messages. | BE-30-ready |
| 24 | A notification or reminder goes only to the intended user and does not reveal a child's medical details. | BE-16-ready. Existing `app.notice` recipient check is covered now as a cross-tenant and wrong-adult denial. |
| 25 | Text and push notifications stay off until the person opts in. | BE-10-ready |
| 26 | Only club admins create, edit or delete shared venues. Team Mom can create non-game events and edit only her own. | BE-9-ready |
| 27 | Child medical and physical clearance is not assumed when data is missing, and parents cannot mark their child as medically cleared. | BE-16-ready. Physical-document portion: `TODO(Juder Q12)`. |
| 28 | Only the two approved Platform Owners can use the Owner Portal, and it does not expose children's records. | BE-27-ready. Pilot plan: keep the portal disabled and prove it exposes no children's data. |
| 29 | Only a linked parent can open or edit that family's Family Profile. Org Admin uses separate limited admin views and cannot change another adult's consent on `app.consent_event`. | **Covered now** on existing family, child, details and `POST /v1/consent` routes. BE-16 adds the new Family Profile routes to the same cells. Org Admin on Family Profile is 403 `forbidden`. |
| 30 | League Admin is off until after the pilot; the server and database deny every League Admin request. | **Covered now** for children's records. League Admin in the pilot is 403 `forbidden` on a same-tenant request. Full shut-off of every League Admin request is spec **134** (BE-3). |

No rule is skipped in full. The only registration-question skips are the document and physical-clearance portions marked `TODO(Juder Q12)`. Registration Q11 (one signature or one per waiver) does not change who may read a signature, so it does not skip rule 2 or rule 5.

## Open questions

Only the owner can settle these. Recommendations are included so approval can be "as recommended".

1. **League Admin shut-off order.** Spec **134** (BE-3) owns making league helpers return no access. Recommend: this foundation's children's-data tests call the same helpers BE-3 lands, and do not ship a second copy of the shut-off.
2. **Registration Q12.** Parent document uploads, and whether mobile uses file picking only or also photos, are unanswered. Recommend: leave document and signed-URL cells as `TODO(Juder Q12)` until that answer and BE-7.
3. **Packet 3 defaults (Jason, not Juder).** Team Mom medical flags, parent team directory, League Admin documents, assistant score changes, volunteer contacts, and direct-message pairs still use the restrictive defaults in the open-questions note. Recommend: keep those defaults in the matrix until Jason changes them.

## Plan

**Approach.** Reuse the existing permission helpers and add only the checks rules 29, 30 and 21 still need. Do not widen table policies so a club can read a child row. Club reads of family data stay on column-limited definer functions tied to an active registration (ADR 0016, ADR 0029). Cross-tenant denial is guardianship plus that registration grant (ADR 0002). The API keeps calling the same helpers. Tests use invented names only (Oakridge Youth and Riverside Youth). Not built here: new product screens, Storage buckets, clearance tables, blueprint-only table names, or the other 26 rules' enforcing tickets.

**Depends on.** Spec **133** for the `team_manager` seed. Spec **134** for League Admin helpers that return false during the pilot. BE-16 for the new Family Profile routes. BE-32 for clearance tables. This foundation can land its harness and the cells that today's schema can already prove, and it leaves the rest marked ready.

### Helper and policy outline

Existing helpers stay, and new checks call them:

- `authz.current_adult_id()`
- `authz.is_active_guardian(p_child)`
- `authz.is_managing_guardian(p_child)`
- `authz.has_permission(p_org, p_permission)`
- `authz.holds_permission(p_org, p_permission)`
- `authz.my_org_ids_with(p_permission)`
- `authz.my_team_ids_with(p_permission)`
- `authz.address_hidden_from_me(p_child)`

Do not add or call `authz.is_org_admin` or `authz.is_org_admin_mfa`. Org Admin is a permission holder, checked with `authz.has_permission` (for example `registration_details.read`, `registrations.manage`, `staff.manage`).

New or tightened helpers, named here so tests and the later build use the same names:

| Helper | Returns true when | Used by |
|---|---|---|
| `authz.is_linked_guardian(p_child uuid)` | The caller has an active guardianship on that child. Same meaning as `is_active_guardian`; one name for rule 29 tests. | Family Profile reads and writes. |
| `authz.can_open_family_profile(p_child uuid)` | `is_linked_guardian`, and the guardianship has not ended. An address restriction still hides only the fields it names. | `GET|PUT /v1/children/:childId/details` and, later, E013/E015/E017 family routes. |
| `authz.can_edit_emergency_contacts(p_child uuid)` | The caller is the managing guardian. Other linked guardians are denied. | Emergency-contact writes. |
| `authz.can_edit_own_consent(p_adult uuid)` | `p_adult` is the caller. | `POST /v1/consent` writes `app.consent_event` for that adult only. Later E008 uses the same table. An Org Admin passing another adult's id is denied. |
| `authz.league_admin_pilot_denied()` | Always true during the pilot: League Admin grants nothing. Spec **134** makes the existing league helpers return no rows; this helper is the single test assertion those helpers are off. | Rule 30 cells. |
| `authz.can_record_coach_clearance(p_org uuid)` | `authz.has_permission(p_org, …)` for the clearance permission BE-32 names. False for every other role, including the other club's Org Admin. | BE-32 commands, once those tables exist. |
| `authz.child_registered_in_org(p_org uuid, p_child uuid)` | The child has an active registration in that club. | Cross-tenant and admin-view checks. A child with no registration in the club is invisible to that club's staff. |

Policy rules for the build:

- RLS stays enabled. Do not `FORCE` RLS. Direct insert, update and delete stay revoked. Commands re-check the helper.
- Do not add an organization branch to `app.child` or the `child_*` tables.
- A person with several roles is judged by the role the server verified for that request. A League Admin who is also a parent keeps only the parent access, and only when the request is a parent request.
- Org Admin does not use Family Profile routes for another family. Admin reads stay on the existing audited admin routes (`registration_details.read`, private-details opening).
- Consent access: `app.consent_event` is self-only. `authz.can_edit_own_consent` is the write check. Org Admin, Coach, Team Mom, League Admin and another guardian cannot insert or read another adult's consent row.
- Coach emergency access stays on `app.take_emergency_details` and the opening log. It is not a Family Profile read.
- Team Mom is `team_manager`. Registrar and Treasurer are off for the pilot: their personas, if seeded, receive no children's-data rows and no login for Treasurer.
- Replacing a policy must remove any broader permissive policy on the same table. Postgres combines permissive policies with OR.

### Fixture design

Two clubs, invented names only: **Oakridge Youth** and **Riverside Youth**. No real names, phones, emails, addresses or birth dates. Use `@example.test` addresses and `+1555…` numbers.

Each club has:

- one Org Admin
- one Coach, assigned to one team
- one Team Mom (`team_manager`), assigned to that same team, once spec **133** seeds the role
- one League Admin of the league that contains Oakridge, with no club role
- one League Admin who is also a parent in Oakridge
- optional negative personas: a Registrar and a Treasurer, both off for the pilot

Families:

- Oakridge family A: managing guardian **Pat**, linked guardian **Lee**, child **A1**, sibling **A2** linked only to Pat
- Oakridge family B: managing guardian **Sam**, child **B1**
- Riverside family C: managing guardian **Rio**, child **C1**
- **Ended**: was linked to A1, guardianship ended
- **Outsider**: signed-in adult with a profile and no link

Also seed, for the tables that exist: an address, a health note, a doctor, insurance, a school, emergency contacts, a registration, a team spot, a waiver signature, an emergency copy for the Oakridge coach, a card payment or fee mark, an `app.consent_event` row for Pat and for Lee, and a notice that names A1. Clearance rows are seeded only after BE-32.

The pgTAP world may extend `tests.seed_world()` rather than replace it. The API harness may extend `apps/api/test/integration/setup.ts`. Both must be able to sign in as each persona. Fixtures never print tokens.

### Test matrix (tests first, separate agent)

Roles in every row: **linked guardian** (Pat or Lee), **managing parent** where the rule differs, **other parent** (Sam, or Ended), **Org Admin** of the same club, **Coach**, **Team Mom** (`team_manager`), **League Admin**. Database denial is zero rows or a command refusal. API denial follows the error table above. A denial body contains no child field.

#### Rule 29 — Family Profile

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 29 read | Linked guardian (Pat, Lee) | Reads A1 details from the `child_*` tables: address, contacts, health, school. Reads only their own `app.consent_event` rows. Does not read Sam's consent or phone. | DB |
| 29 read | Linked guardian | `GET /v1/children/:id/details` succeeds for A1. | API |
| 29 edit | Linked guardian | Can save permitted detail fields on A1. | DB and API |
| 29 edit contacts | Linked guardian who is not managing (Lee) | Emergency-contact change denied. API 404 `not_found` on today's child route, because the write is not a named 403 case. | DB and API |
| 29 edit contacts | Managing parent (Pat) | Emergency-contact change allowed. | DB and API |
| 29 read | Other parent (Sam) | No A1 details. API 404 `not_found`. | DB and API |
| 29 read | Ended guardian | No A1 details. API 404 `not_found`. | DB and API |
| 29 read | Coach | No Family Profile rows for A1. API 404 `not_found`. Emergency page, if used, is the separate audited opening, and still no address, doctor, insurance or birth date. | DB and API |
| 29 read | Team Mom | No Family Profile rows, no medical, no documents, no waivers. API 404 `not_found`. | DB and API |
| 29 read | League Admin | No Family Profile rows. Same-tenant League Admin request: API 403 `forbidden`. | DB and API |
| 29 read | Org Admin | Family Profile route denied with API 403 `forbidden`. Separate admin view returns only fields that admin may see for an active registration in that club. | DB and API |
| 29 consent | Org Admin | Cannot read or write Lee's or Pat's `app.consent_event` rows. `POST /v1/consent` (and later E008) cannot change another adult's consent. Those rows stay unchanged. API 403 `forbidden`. | DB and API |
| 29 consent | Linked guardian | Reads and writes only their own `app.consent_event` rows. | DB and API |
| 29 consent | Coach, Team Mom, other parent, League Admin | Cannot read or write another adult's `app.consent_event` rows. League Admin same-tenant API: 403 `forbidden`. Other roles: 404 `not_found` when the row is not theirs to know. | DB and API |
| 29 consent | Riverside adult | Cannot read Oakridge `app.consent_event` rows. API 404 `not_found`. | DB and API |
| 29 edit | Coach, Team Mom, other parent | Edit denied. A1 details unchanged. API 404 `not_found`. | DB and API |
| 29 edit | League Admin | Edit denied. A1 details unchanged. API 403 `forbidden`. | DB and API |

Each of Coach, Team Mom, League Admin, other parent and Org Admin is a separate negative test, as BE-16 requires.

#### Rule 30 — League Admin denied

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 30 | League Admin only | Zero rows on every children's-data table in the list above. | DB |
| 30 | League Admin only | Same-tenant children's-data API reads and writes: 403 `forbidden`. | API |
| 30 | League Admin who is also a parent, requesting as League Admin | Same denial. Parent access is not used for that request. API 403 `forbidden`. | DB and API |
| 30 | League Admin who is also a parent, requesting as parent | Only that parent's own children, same as rule 29. | DB and API |
| 30 | League Admin | Other club's children: API 404 `not_found`. | DB and API |

#### Settings — non-admin, same-tenant 403

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 15 | Coach, Team Mom, parent, League Admin | Settings read or write in their own club: API 403 `forbidden`. No settings fields in the body. | API |
| 15 | Org Admin of the other club | Other club's settings: API 404 `not_found`. | API |

#### Rule 21 — manual clearance, BE-32-ready

These cells are written with the harness and stay blocked until BE-32 creates the tables. They are not skipped.

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 21 set background check | Org Admin of that club | Mark stored. One audit row with actor and time. Status only, no report. | DB and API |
| 21 revoke background check | Org Admin of that club | Mark revoked. One audit row. Coach is not cleared. | DB and API |
| 21 set certification | Org Admin of that club | Mark stored. One audit row. | DB and API |
| 21 revoke certification | Org Admin of that club | Mark revoked. One audit row. | DB and API |
| 21 | Coach | Cannot set or revoke either mark, cannot forge the recording admin or source, cannot write the table directly. API 404 `not_found`. | DB and API |
| 21 | Team Mom | Same denial. API 404 `not_found`. | DB and API |
| 21 | League Admin | Same denial. Same-tenant API: 403 `forbidden`. | DB and API |
| 21 | Parent | Same denial. API 404 `not_found`. | DB and API |
| 21 | Org Admin of the other club | Same denial. Oakridge marks unchanged. API 404 `not_found`. | DB and API |
| 21 | Any role | A coach with no valid recorded result does not appear cleared. | DB and API |

#### Cross-tenant denial — every existing children's-data table

For each table in the children's-data list, and for each role (linked guardian, other parent, Org Admin, Coach, Team Mom, League Admin) signed in to Oakridge:

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| Cross-tenant | Each matrix role in Oakridge | `SELECT` of Riverside rows returns 0. Direct `INSERT`/`UPDATE`/`DELETE` refused. Check is guardianship plus the registration grant. | DB |
| Cross-tenant | Each matrix role in Oakridge | API read or write aimed at Riverside's child, registration, payment, waiver signature, notice or waitlist entry: 404 `not_found`, and the body has no Riverside child field. | API |
| Cross-tenant | Riverside Org Admin | Cannot read Oakridge family A details, payments or signatures. API 404 `not_found`. | DB and API |
| Cross-tenant | Oakridge linked guardian | Cannot read Riverside child C1 by id. API 404 `not_found`. | DB and API |

`app.child` and the `child_*` tables have no club id. The assertion is: Oakridge staff who are not guardians of C1 read zero C1 rows, and a Riverside guardian reads zero A1 rows.

#### Rule 5, covered with rule 29

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 5 | Linked guardian | Can open A1. Cannot open B1 or C1 by changing the child id. API 404 `not_found`. | DB and API |
| 5 | Coach, Team Mom, Org Admin using a family route | Cannot open another child's medical or insurance details by changing the id. API 404 `not_found`, except Org Admin on the Family Profile route, which is 403 `forbidden`. | DB and API |
| 5 | League Admin | Cannot open another child's medical or insurance details. Same-tenant API 403 `forbidden`. Other club: 404 `not_found`. | DB and API |

### Security-review checklist

The later implementation pull request is not done until a reviewer can tick each line.

- **Minors' data.** No minor has a login. Fixtures use invented children only. Birth date, address, health, doctor, insurance, school, contacts, waiver signer email and payment rows stay in their own tables. Coach and Team Mom tests prove the split. A hidden address stays hidden from the named guardian, including when that guardian is also an admin.
- **Who can read whose data.** Every new or changed policy calls an existing or named `authz` helper. No `is_org_admin`. Definer functions use `search_path = ''`. RLS is enabled, not forced. The matrix uses two clubs. A multi-role user does not gain League Admin access during the pilot. Registrar is off. Treasurer login is off.
- **Storage and signed URLs.** Waivers today are PDF bytes in Postgres, returned by the API, not by a public link. The review confirms no waiver or future eligibility file is bundled into web or mobile code, and no signed URL is logged or stored on the device. BE-7's 60-second signed URL, when it exists, is on this checklist: private bucket, API authorization first, audit row for every view, `cache-control: no-store`. Until `TODO(Juder Q12)` is answered, the review records that document upload is not in this foundation.
- **Logging without personal data.** Request logs keep the allowlist. Tests fail if a log line, error body or audit row shown to a role that can read activity contains a child name, birth date, address, health note, phone, email, policy number or document bytes. Audit rows name the item, not its content, matching ADR 0029.
- **Consent.** Family consent is `app.consent_event` only. Only the adult reads or changes their own rows. Org Admin never edits another adult's consent. The Org Admin negative test is mandatory.
- **Audit.** Rule 21 set and revoke each write an append-only row. Application roles cannot update or delete `audit.entry` or `audit.entry_sensitive`.
- **Background checks.** Status, dates and provider reference only. No report contents in tables, fixtures, logs or API responses.
- **Secrets.** No service-role key, database URL or token in the repo, the brief, or test output.
- **Cross-tenant.** The table list in this brief is the checklist. A new children's-data table added later is not covered until it is added to the list and the matrix.
- **Live RLS.** After local pgTAP, a read-only check of live policies and grants on the children's-data tables matches the migrations. No write to a hosted database.

### `scripts/verify` plan

- **This pull request:** brief only. `scripts/verify --quick` is the check that can run. It is not a full pass. No pgTAP and no API integration tests are added here.
- **After approval, tests first:** the separate agent adds pgTAP and API integration files. Those tests are expected to fail until the helpers exist. Database tests use `scripts/db test --fresh`. API tests use the local stack only.
- **Live RLS, read-only:** once pgTAP has run locally, verify live RLS read-only against the same children's-data tables: RLS enabled, policies present, grants match the migrations. Record the result. Do not write to staging or production.
- **After the build:** `scripts/verify --quick`, then the slower tests for the areas touched (`scripts/verify --e2e-plan`). Full lane ends with one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. The report names the tier that ran.
- **Never:** hosted writes, production changes, or secrets in the check output.

## Open points already decided (do not reopen in the build)

- League Admin is off until after the pilot (Jason, 2026-12-28).
- Pilot staff roles are Org Admin, Coach and Team Mom. Parents keep family access. Registrar is off. Treasurer login is off.
- Team Mom is `team_manager`, seeded in spec **133**.
- Manual coach clearance is the pilot path. Yardstik is not required for rule 21.
- Restrictive packet 3 defaults stay until Jason changes them.
- Repo wins over stale blueprint names and over a blanket 403.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written (2026-12-29). No helpers, migrations or tests, by instruction. Board unreachable, so the card is `#TBD`.
- [x] Brief updated (2026-12-29) with the Tech Lead's resolutions: 404 vs 403, permission helpers, real `child_*` tables, `team_manager`, pilot roles, live RLS read-only check.
- [x] Brief updated (2026-12-29): family consent is `app.consent_event` (schema 3.21). No `notification_preference` table. Org Admin never edits another adult's consent.

### Changed after approval

### Deferred

- Full BE-31 close-out of rules marked BE-xx-ready.
- Document and signed-URL tests, until `TODO(Juder Q12)` and BE-7.
