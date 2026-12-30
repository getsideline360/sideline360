# 138 — Children's-data access rules: BE-31 foundation

**Lane:** full — who can read or change whose data, children's personal and sensitive data, and append-only audit (`docs/rules.md` risky areas; principles I, II, IV, XII).

**Status:** brief only. Nothing is built. The owner approves this brief before any helper, policy, migration or test is written. Tests, when approved, are written first by a separate agent.

**Ticket:** BE-31 foundation. Related tickets: BE-16 (rule 29), BE-3 (rule 30), BE-32 (rule 21), BE-30 (rule 23). Parallel briefs: spec **136** seeds `team_manager`, spec **137** turns League Admin access off, spec **139** is division capacity.

**Card:** #38

## What and why

The pilot requires all 30 children's-data access rules, proved in the database and on the API. This brief is only the foundation: a two-club fixture and a role matrix the later tickets reuse. It covers rule 29 on today's family routes, rule 21 as ready for the clearance ticket, and cross-tenant denial on the tables listed below. Rule 30 waits on spec **137**.

Hiding a control in the app does not complete a rule. A rule is done only when pgTAP and an API test both pass on the commit under test.

## Principles touched (confirmed from `docs/rules.md`)

| Principle | Why this change touches it | How the plan keeps it |
|---|---|---|
| **I. Tenant Isolation** | Every children's-data table needs RLS that calls shared `authz` functions. A persona × table matrix must prove org A cannot read or change org B's rows. | Checks use the existing permission helpers. The matrix uses two clubs. Child rows have no `organization_id` (ADR 0002). Club access is the recorded registration grant (ADR 0016). Cross-tenant checks go through guardianship plus that grant. |
| **II. Data Minimization and the Sensitivity Split** | Family details, medical notes, addresses, documents, birth dates and background-check status are sensitive. Coaches and volunteers cannot read those tables unless a spec names the need. Personal data must not appear in logs. | Rule 29 keeps family details on the linked guardians. Coach emergency reads stay on the existing audited opening (048). Team Manager, League Admin and other parents get negative tests. Logs keep the existing allowlist. |
| **IV. Append-Only Audit** | Rule 21 requires each manual clearance set or revoke to be logged. | Clearance tests, once those tables exist, assert one audit row per set and per revoke, with actor and time, and no report contents. Application roles still cannot update or delete audit rows. |
| **XII. Background Checks Stored as Status Only** | Rule 21 is the clearance rule. The product stores status, provider reference and dates, never the report. | The clearance cells read status only. No test fixture stores a report body. |

Also in view: **V** (linked guardians and equal access), **VII** (consent is the adult's own record), **III** and **IX** (documents and signed URLs, once that ticket exists). This foundation adds no new personal field.

## Goal

After approval and the later build of this foundation:

1. The API and RLS keep using the existing `authz` helpers. This foundation adds no duplicate helper.
2. A two-club fixture and a role matrix can run in pgTAP and in API integration tests.
3. Rule 29 holds on the routes that exist today. Child routes answer 404 `not_found` to anyone who is not a guardian of that child.
4. Rule 30 is tested after spec **137** lands. Until then those cells stay blocked.
5. Rule 21 cells are written and marked ready for the clearance ticket: they wait until the clearance tables exist, then prove only that club's Org Admin can set or revoke a mark, and that each change is logged.
6. Every table marked in scope below has a cross-tenant denial cell for each role in the matrix.

## Non-goals

- No application code, migration or test in this pull request.
- Not the full close-out of all 30 rules. Rules whose enforcing tickets have not landed stay marked ready for that ticket.
- Not the new Family Profile, pagination or notification endpoints, except the access cells those routes must pass.
- Not spec 137's workspace list, not the clearance tables, not the direct-message tables.
- Not document storage, not the Owner Portal, not waitlist shipping.
- Not a change to `docs/rules.md` or any ADR.
- No hosted database access, no real family data, no secrets in fixtures.
- No new preference table. Family consent stays on `app.consent_event`.
- No new helper for emergency contacts. Any linked guardian can view and edit them.

## Done when

- A1. The owner has approved this brief. Until then the branch contains only `specs/138-child-data-access/brief.md`.
- A2. After approval, a separate agent writes the tests in the matrix below first. If a new test fails against today's code, stop, report it to the owner, and open a separate card for it. Do not change the test or the product to make that failure pass inside this brief.
- A3. Rule 29: any linked guardian, managing or added, can read and edit the child's details, including emergency contacts. Anyone who is not a guardian of that child, including Coach, Team Manager, Org Admin, League Admin, an unlinked parent and a parent whose link ended, gets 404 `not_found` on the child routes. A database check shows each adult reads only their own `app.consent_event` rows. Any linked guardian who registers the child signs that child's waivers.
- A4. Rule 30, after spec **137**: a League Admin receives no children's-data rows. Child routes still answer 404 `not_found`. A League Admin who is also a linked parent keeps only that parent's access on a child route.
- A5. Rule 21, once the clearance tables exist: only that club's Org Admin can set or revoke a background-check mark and a certification mark; each of the four actions writes an audit row; Coach, Team Manager, League Admin, Parent and the other club's Org Admin are denied.
- A6. Cross-tenant: for every table marked in scope, each matrix role in club A reads zero of club B's rows and cannot write them. The API answer is 404 `not_found`.
- A7. All 30 rules appear in the status list, each marked covered now, ready for a named ticket, or waiting on an open question written in plain words.
- A8. The security-review checklist is filled in the later implementation pull request. `scripts/verify` (full) is the pass for that build. This brief pull request changes only the brief.
- A9. After pgTAP has run, RLS and grants on the in-scope tables are checked read-only on the **local** database that `scripts/db test` uses. The person who runs the local tests runs this check. Hosted databases are not part of this brief.

## Out of scope

- Screens, mobile offline copies, and the permission-denied page itself.
- Creating `team_manager` (spec **136**). This brief uses that role key once the seed lands.
- Turning League Admin access off (spec **137**).
- Manual clearance commands.
- Direct-message tables.
- Eligibility-document storage and signed URLs, except the checklist item that the later review must cover them.
- Changing Treasurer memberships. Treasurer login stays off for the pilot tests.

## What changes (when built, after approval)

- **Data:** no new children's-data table. Test fixtures only. Family details stay on `app.child`, `app.child_sensitive`, `app.child_address`, `app.child_contact`, `app.child_health`, `app.child_doctor`, `app.child_insurance`, `app.child_school` and `app.adult_private`. Family consent stays on `app.consent_event`.
- **API:** child routes keep 404 `not_found` for anyone who is not a guardian. This brief does not add an error code. Spec **137** owns `forbidden` and when it is used.
- **Screens:** none.

## Error answers

| Case | API answer |
|---|---|
| A child route, for anyone who is not a guardian of that child | 404 `not_found` |
| Cross-tenant access, or a resource the caller must not learn exists | 404 `not_found` |
| A Settings route, when that ticket exists and the caller is not an admin of that club | waiting on the settings ticket; spec **137** owns the answer code |
| Existing 403 codes `not_managing` and `not_admin` | unchanged |

A denial body contains no child field. Child routes do not look up a child's registrations in order to choose between 403 and 404.

## Today's surface (from the repo)

- The API runs each request as `authenticated`. RLS decides the rows. Writes go through `app.*` commands.
- `packages/contracts/src/errors.ts` has `not_found` (404), `not_managing` (403) and `not_admin` (403).
- Access checks name a permission (ADR 0015). Live helpers include `authz.has_permission`, `authz.holds_permission`, `authz.my_org_ids_with`, `authz.my_org_ids_holding`, `authz.my_team_ids_with`, `authz.is_active_guardian` and `authz.is_managing_guardian`.
- Tables use `ENABLE ROW LEVEL SECURITY`. This foundation keeps that.
- Family routes that exist: `GET /v1/children`, `GET|PATCH /v1/children/:childId`, `GET|PUT /v1/children/:childId/details`, `GET /v1/family/events`, `GET /v1/family/needs-you`, guardian invite and removal routes, `POST /v1/consent`, `GET /v1/notices`.
- `POST /v1/consent` takes an installation id, a purpose and yes or no. It writes the caller's own `app.consent_event` row. `consent_event_select` lets an adult read only their own rows.
- `app.save_child_details` lets any active guardian save the child's details, including emergency contacts.
- Any linked guardian can view and edit a child's emergency contacts.
- Any linked guardian who registers the child signs that child's waivers, consistent with `app.register_child`, `app.save_waiver_signatures` and rule V.
- The API has no per-request role. Access is whatever the signed-in account holds.
- Roles in migrations today: `org_admin`, `coach`, `registrar`, `treasurer`, `league_admin`. Team Manager is `team_manager`, seeded in spec **136**.
- Signed waivers live in Postgres (`app.waiver_file.bytes`). Coach emergency details are `POST /v1/emergency/details` and `POST /v1/emergency/openings`.
- Request logs allow only `requestId`, `method`, route pattern, `status`, `durationMs`, `adultId` and `error.code`.

## Tables: in scope and out of scope

The in-scope list is the checklist for this foundation. A table left off both lists is a mistake.

### In scope

| Table | Migration | What it holds |
|---|---|---|
| `app.child` | 03 | Child's name. No `organization_id`. |
| `app.child_sensitive` | 03 | Date of birth. |
| `app.adult` | 03 | Guardian and staff names. A co-guardian can read the other guardian's name. |
| `app.adult_private` | 03 | Guardian phone. Self only. |
| `app.guardianship` | 04 | Who is linked to the child, and who is managing. |
| `app.guardian_invite` | 04 | Pending guardian invite for a child. |
| `app.guardian_invite_contact` | 04 | Invite contact. Managing guardian only. |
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
| `app.push_outbox` | 05 | Push rows for a notice. No `authenticated` grant. Rule 24: a caller cannot read another adult's rows, and a payload carries no medical details. |
| `app.consent_event` | 05 | The adult's own consent, per channel and purpose. Only that adult reads it. |
| `audit.entry_sensitive` | 06 | Sensitive audit payload. No application role reads it. |

### Out of scope for this checklist

| Table | Why it is out |
|---|---|
| `app.chat_post`, `app.chat_post_history`, `app.chat_mention`, `app.chat_report` | Chat stores no child id, child name or guardianship. The existing chat tests already prove that. Free text a parent types is not a stored child record. These tables stay on the existing persona matrix. |
| `app.chat_room`, `app.chat_reaction`, `app.chat_room_state`, `app.chat_viewer` | Same chat slice. No child record. |
| `app.season_waitlist` | Club setup for a season: on or off, and offer days. No child id. `app.waitlist_entry` is in scope. |
| `app.waiver_file`, `app.season_waiver`, `app.waiver_opening` | Club PDFs and the adult who opened one. Cross-tenant tests still prove club B cannot read club A's waiver files through the admin routes. |
| `app.season_questions` | Club form setup. No child answers. |

Tables later tickets create, and that join the in-scope list then: eligibility documents, background checks, coach clearance, direct threads and direct messages.

## All 30 access rules

Status is for **this foundation**, not a claim that the rule is already enforced.

| Rule | Required access rule | Status |
|---|---|---|
| 1 | A coach sees only athletes currently on their own team, even when a sibling is on another team. | Ready for the roster ticket |
| 2 | Team Manager never receives medical information, documents, signed waivers or coach notes. Team Manager also sees no medical completion flag, including `provided` and `not_provided`. | Ready for the roster ticket. Spec **136** must seed `team_manager` without `own_team_emergency.read`, because that permission is the coach emergency read of health notes. Document tests wait on the open document question below. |
| 3 | Team Manager's family view lists only athletes on her own team. | Ready for the roster ticket |
| 4 | Family payments and balances are visible only to club admins and the family itself; coaches and Team Manager never receive them. | Ready for the payments ticket. Cross-tenant denial on `app.card_payment` and `app.fee_mark` is covered now. |
| 5 | A parent can open only children linked to that parent. Parents see only their own children, with no team directory. No role can open another child's medical or insurance details by changing the address. | **Covered now** on existing child and details routes. Document tests wait on the open document question below. |
| 6 | Children's documents and staff certificates are stored privately on the server and are never bundled into web code or saved in the browser. | Ready for the documents ticket. Waiting on the open document question below. |
| 7 | Parents and Team Manager never see play counts. | Ready for the game-day ticket |
| 8 | Only a team's coach or a club admin can assign a Sideline Assistant or open coach-only pages. | Ready for the game-day ticket |
| 9 | A parent sees attendance only for their own children. | Ready for the attendance ticket |
| 10 | A parent can answer RSVPs only for their own linked children. | Ready for the attendance ticket |
| 11 | Only the designated scorekeeper changes the quarter, and only authorized game staff change the score or record check-ins. | Ready for the game-day ticket |
| 12 | A coach or Team Manager can open a Volunteers drawer only for their own team. | Ready for the volunteers ticket |
| 13 | Coaches view volunteer spots and cannot create, edit or assign them. Parents claim or cancel only their own spots. | Ready for the volunteers ticket |
| 14 | Only club admins can open club finances, payouts, refunds, billing and add-on purchases. | Ready for the payments ticket |
| 15 | Only club admins can open club settings, manage users and roles, or view other staff members' background checks and compliance records. | Ready for the staff ticket. The Settings cells wait on the settings ticket. |
| 16 | Each staff member sees and changes only their own compliance record. | Ready for the clearance ticket |
| 17 | Exports are limited to club admins and include only the approved fields. | Ready for the roster ticket |
| 18 | Every role sees a permission-denied page with a way back, and previously loaded child data is cleared. | Ready for the family-routes ticket for club-addressed denials. Child routes stay 404. The page itself is a client ticket. |
| 19 | Roles and team access come from the signed-in account. Changing the address or finishing onboarding cannot grant a role. | Ready for spec **137** and the staff ticket |
| 20 | A Treasurer only receives the payment-link email and cannot be invited as an admin or sign in. | Ready for the staff ticket. Treasurer login is off in these tests. |
| 21 | No staff member appears cleared without a recorded, valid result. Only that club's Org Admin can manually record or revoke a coach's background check and certification; each action logs the date and the admin. | **Ready for the clearance ticket.** Harness cells are specified now. |
| 22 | Parents receive only announcements addressed to them. Drafts, schedules and read lists stay with authorized senders. | Ready for the announcements ticket |
| 23 | A user can read only their own direct messages. | Ready for the direct-message ticket |
| 24 | A notification or reminder goes only to the intended user and does not reveal a child's medical details. | Ready for the family-routes ticket. `app.notice` and `app.push_outbox` are in scope now for recipient and cross-tenant denial. |
| 25 | Text and push notifications stay off until the person opts in. | Ready for the announcements ticket |
| 26 | Only club admins create, edit or delete shared venues. Team Manager can create non-game events and edit only her own. | Ready for the schedule ticket |
| 27 | Child medical and physical clearance is not assumed when data is missing, and parents cannot mark their child as medically cleared. | Ready for the family-routes ticket. Physical-document tests wait on the open document question below. |
| 28 | Only the two approved Platform Owners can use the Owner Portal, and it does not expose children's records. | Ready for the owner-portal ticket. The portal stays unused in these tests, and the tests prove it exposes no children's data. |
| 29 | Only a linked parent can open or edit that family's Family Profile. Any linked guardian can view and edit emergency contacts. Org Admin uses separate limited admin views. Only the adult reads their own `app.consent_event` rows. | **Covered now** on existing family, child and details routes. Child routes answer 404 to Org Admin and to every other non-guardian. |
| 30 | League Admin is off until after the pilot; the server and database deny every League Admin request. | **Depends on spec 137.** Not covered until that brief lands. Child routes still answer 404. |

No rule is skipped in full. Document and physical-clearance tests wait on the document question below.

## Open questions

Only the owner can settle these.

1. **Document uploads.** May parents upload eligibility documents, and does mobile use file picking only or also photos? Document and signed-URL tests wait on that answer.
2. **League Admin helpers.** Spec **137** owns making league helpers return no access, and owns the `forbidden` code. This foundation's rule 30 tests call those helpers after 137 lands, and do not ship a second copy.
3. **League Admin documents, assistant score changes, volunteer contacts, and direct-message pairs.** This brief uses the narrower reading: League Admin gets no documents, an assistant who is not the scorekeeper does not change the score, volunteer replies carry no parent phone or email, and direct messages stay between the two adults. The owner can widen any of those later. Team Manager medical flags and the parent team directory are settled below.

## Plan

**Approach.** Reuse the existing permission helpers. Do not widen table policies so a club can read a child row. Club reads of family data stay on column-limited definer functions tied to an active registration (ADR 0016, ADR 0029). Cross-tenant denial is guardianship plus that registration grant (ADR 0002). Tests use invented names only (Oakridge Youth and Riverside Youth).

**Depends on.** Spec **136** for the `team_manager` seed, without `own_team_emergency.read`. Spec **137** before rule 30 can be marked covered. The family-routes ticket for any new Family Profile route. The clearance ticket for the clearance tables.

### Helper and policy outline

Tests and policies call the helpers that already exist:

- `authz.current_adult_id()`
- `authz.is_active_guardian(p_child)`
- `authz.is_managing_guardian(p_child)`
- `authz.my_active_child_ids()`
- `authz.has_permission(p_org, p_permission)`
- `authz.holds_permission(p_org, p_permission)`
- `authz.my_org_ids_with(p_permission)`
- `authz.my_team_ids_with(p_permission)`
- `authz.address_hidden_from_me(p_child)`

This foundation adds no new `authz` function. Org Admin is a permission holder, checked with `authz.has_permission`. Clearance writes, when those tables exist, use the same permission check. League Admin denial uses the league helpers after spec **137** makes them return no access.

Policy rules for the build:

- RLS stays enabled. Direct insert, update and delete stay revoked. Commands re-check the helper.
- Do not add an organization branch to `app.child` or the `child_*` tables.
- A person who holds more than one role keeps every access those roles already grant. On a child route, a linked parent reads their own children. There is no separate "request as League Admin" switch.
- Org Admin does not use a child route to read another family. Admin reads stay on the existing audited admin routes (`registration_details.read`, private-details opening).
- `app.consent_event` stays self-only. `POST /v1/consent` has no field for another adult.
- Coach emergency access stays on `app.take_emergency_details` and the opening log. It is not a family-details read. Team Manager does not receive that read.
- Any linked guardian can view and edit a child's emergency contacts. There is no `authz.can_edit_emergency_contacts` helper, and no test refuses an added guardian.
- Any linked guardian who registers the child signs that child's waivers. This foundation does not add a waiver-signing test, and it does not refuse an added guardian.
- Registrar and Treasurer receive no children's-data rows in these tests. Treasurer login is off.
- Replacing a policy must remove any broader permissive policy on the same table. Postgres combines permissive policies with OR.

### Fixture design

Two clubs, invented names only: **Oakridge Youth** and **Riverside Youth**. No real names, phones, emails, addresses or birth dates. Use `@example.test` addresses and `+1555…` numbers.

Each club has:

- one Org Admin
- one Coach, assigned to one team
- one Team Manager (`team_manager`), assigned to that same team, once spec **136** seeds the role
- one League Admin of the league that contains Oakridge, with no club role
- one adult who is both a League Admin and a linked parent in Oakridge
- optional negative personas: a Registrar and a Treasurer

Families:

- Oakridge family A: managing guardian **Pat**, linked guardian **Lee**, child **A1**, sibling **A2** linked only to Pat
- Oakridge family B: managing guardian **Sam**, child **B1**
- Riverside family C: managing guardian **Rio**, child **C1**
- **Ended**: was linked to A1, guardianship ended
- **Outsider**: signed-in adult with a profile and no link

Also seed, for the tables that exist: an address, a health note, a doctor, insurance, a school, emergency contacts, a registration, a team spot, a waiver signature, an emergency copy for the Oakridge coach, a card payment or fee mark, an `app.consent_event` row for Pat and for Lee, a notice that names A1, and a `push_outbox` row for that notice. Clearance rows are seeded only after those tables exist.

The pgTAP world may extend `tests.seed_world()`. The API harness may extend `apps/api/test/integration/setup.ts`. Fixtures never print tokens.

### Test matrix (tests first, separate agent)

Roles in every row: **linked guardian** (Pat or Lee), **other parent** (Sam, or Ended), **Org Admin** of the same club, **Coach**, **Team Manager** (`team_manager`), **League Admin**. Database denial is zero rows or a command refusal. A denial body contains no child field.

#### Rule 29 — family details

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 29 read | Linked guardian (Pat, Lee) | Reads A1 details: address, contacts, health, school. Reads only their own `app.consent_event` rows. | DB |
| 29 read | Linked guardian | `GET /v1/children/:id/details` succeeds for A1. | API |
| 29 edit | Linked guardian (Pat and Lee) | Each can save permitted detail fields on A1, including emergency contacts. | DB and API |
| 29 read | Other parent (Sam) | No A1 details. API 404 `not_found`. | DB and API |
| 29 read | Ended guardian | No A1 details. API 404 `not_found`. | DB and API |
| 29 read | Coach | No family-detail rows for A1. API 404 `not_found`. The emergency page, if used, is the separate audited opening, and still no address, doctor, insurance or birth date. | DB and API |
| 29 read | Team Manager | No family-detail rows, no medical details, no medical completion flag (`provided` or `not_provided`), no documents, no waivers. API 404 `not_found`. | DB and API |
| 29 read | League Admin | No family-detail rows. API 404 `not_found`. | DB and API |
| 29 read | Org Admin | Child route denied with API 404 `not_found`. The separate admin view returns only fields that admin may see for an active registration in that club. | DB and API |
| 29 consent | Each adult | Reads only their own `app.consent_event` rows. Another adult's rows are not visible. | DB |
| 29 edit | Coach, Team Manager, other parent, League Admin, Org Admin | Edit of A1 details denied. A1 details unchanged. API 404 `not_found`. | DB and API |

Each of Coach, Team Manager, League Admin, other parent and Org Admin is a separate negative test.

#### Rule 30 — League Admin, after spec 137

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 30 | League Admin only | Zero rows on every in-scope table. | DB |
| 30 | League Admin only | Child-route reads and writes: 404 `not_found`. | API |
| 30 | Adult who is both League Admin and a linked parent | On a child route, only that parent's own children, same as rule 29. | DB and API |
| 30 | League Admin | Other club's children: API 404 `not_found`. | DB and API |

#### Settings — waiting on the settings ticket

No Settings route is in this brief. These cells wait until that ticket lands. Spec **137** owns the `forbidden` code.

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 15 | Coach, Team Manager, parent, League Admin | Waiting on the settings ticket. Not run in this foundation. | API |
| 15 | Org Admin of the other club | Waiting on the settings ticket. Not run in this foundation. | API |

#### Rule 21 — manual clearance, ready for the clearance ticket

These cells are written with the harness and stay blocked until the clearance tables exist.

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 21 set background check | Org Admin of that club | Mark stored. One audit row with actor and time. Status only, no report. | DB and API |
| 21 revoke background check | Org Admin of that club | Mark revoked. One audit row. Coach is not cleared. | DB and API |
| 21 set certification | Org Admin of that club | Mark stored. One audit row. | DB and API |
| 21 revoke certification | Org Admin of that club | Mark revoked. One audit row. | DB and API |
| 21 | Coach | Cannot set or revoke either mark, cannot forge the recording admin or source, cannot write the table directly. API 404 `not_found`. | DB and API |
| 21 | Team Manager | Same denial. API 404 `not_found`. | DB and API |
| 21 | League Admin | Same denial. API 404 `not_found`. | DB and API |
| 21 | Parent | Same denial. API 404 `not_found`. | DB and API |
| 21 | Org Admin of the other club | Same denial. Oakridge marks unchanged. API 404 `not_found`. | DB and API |
| 21 | Any role | A coach with no valid recorded result does not appear cleared. | DB and API |

#### Cross-tenant denial — every in-scope table

For each in-scope table, and for each role signed in to Oakridge:

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| Cross-tenant | Each matrix role in Oakridge | `SELECT` of Riverside rows returns 0. Direct `INSERT`/`UPDATE`/`DELETE` refused. Check is guardianship plus the registration grant. | DB |
| Cross-tenant | Each matrix role in Oakridge | API read or write aimed at Riverside's child, registration, payment, waiver signature, notice or waitlist entry: 404 `not_found`, and the body has no Riverside child field. | API |
| Cross-tenant | Riverside Org Admin | Cannot read Oakridge family A details, payments or signatures. API 404 `not_found`. | DB and API |
| Cross-tenant | Oakridge linked guardian | Cannot read Riverside child C1 by id. API 404 `not_found`. | DB and API |
| Cross-tenant | Each matrix role | `app.push_outbox` has no `authenticated` read. A caller cannot read another adult's outbox row. | DB |
| Cross-tenant | Each matrix role | `app.adult` names of Riverside guardians are not readable unless the caller is a co-guardian or staff reader under the existing policy. | DB |

`app.child` and the `child_*` tables have no club id. The assertion is: Oakridge staff who are not guardians of C1 read zero C1 rows, and a Riverside guardian reads zero A1 rows.

#### Rule 5, covered with rule 29

| Rule | Role | Expected result | Layer |
|---|---|---|---|
| 5 | Linked guardian | Can open A1. Cannot open B1 or C1 by changing the child id. API 404 `not_found`. | DB and API |
| 5 | Coach, Team Manager, Org Admin, League Admin | Cannot open another child's medical or insurance details by changing the id. API 404 `not_found`. | DB and API |
| 5 | Parent | Sees only their own linked children. A team directory request is denied and returns no other child's row. API 404 `not_found`. | DB and API |
| 2 | Team Manager | Roster, player and family responses omit medical details and medical completion flags, including from counts and filters. A direct medical request returns 404 `not_found`. | DB and API |

### Security-review checklist

The later implementation pull request is not done until a reviewer can tick each line.

- **Minors' data.** No minor has a login. Fixtures use invented children only. Birth date, address, health, doctor, insurance, school, contacts, waiver signer email and payment rows stay in their own tables. Coach and Team Manager tests prove the split. A hidden address stays hidden from the named guardian.
- **Who can read whose data.** Policies call the existing `authz` helpers. Definer functions use `search_path = ''`. RLS is enabled. The matrix uses two clubs. Child routes answer 404 to every non-guardian.
- **Storage and signed URLs.** Waivers today are PDF bytes in Postgres, returned by the API. The review confirms no waiver or future eligibility file is bundled into web or mobile code, and no signed URL is logged or stored on the device. When document view URLs exist: private storage, API authorization first, audit row for every view, `cache-control: no-store`. Document upload stays out of this foundation until the owner answers the open question.
- **Logging without personal data.** Request logs keep the allowlist. Tests fail if a log line, error body or audit row shown to a role that can read activity contains a child name, birth date, address, health note, phone, email, policy number or document bytes. Audit rows name the item, not its content, matching ADR 0029.
- **Consent.** Family consent is `app.consent_event` only. The database test shows each adult reads only their own rows.
- **Audit.** Rule 21 set and revoke each write an append-only row. Application roles cannot update or delete `audit.entry` or `audit.entry_sensitive`.
- **Background checks.** Status, dates and provider reference only. No report contents in tables, fixtures, logs or API responses.
- **Secrets.** No service-role key, database URL or token in the repo, the brief, or test output.
- **Cross-tenant.** The in-scope table list is the checklist. A new children's-data table added later is not covered until it is added to the list and the matrix.
- **Local RLS.** After local pgTAP, a read-only check of the local database's policies and grants on the in-scope tables matches the migrations.

### `scripts/verify` plan

- **This pull request:** brief only. `scripts/verify --quick` is the check that can run. It is not a full pass.
- **After approval, tests first:** the separate agent adds pgTAP and API integration files. Database tests use `scripts/db test --fresh`. API tests use the local stack only.
- **A new test that fails:** if a new test fails against today's code, stop, report it to the owner, and open a separate card for it. Do not adjust the test or the product inside this brief to make the failure pass.
- **Local RLS, read-only:** once pgTAP has run, check the local database: RLS enabled, policies present, grants match the migrations. Record the result.
- **After the build:** `scripts/verify --quick`, then the slower tests for the areas touched. Full lane ends with one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. The report names the tier that ran.

## Points this brief treats as settled for the tests

- League Admin access is off for the pilot tests, after spec **137**.
- Pilot staff roles in these tests are Org Admin, Coach and Team Manager. Parents keep family access. Registrar is off. Treasurer login is off.
- Team Manager is `team_manager`, seeded in spec **136**, without the coach emergency permission.
- Manual coach clearance is the pilot path.
- The narrower readings in open question 3 stay until the owner widens them.
- Team Manager sees no medical information, not even completion flags (`provided` or `not_provided`). Parents see only their own children, with no team directory.
- Child routes stay 404 for every non-guardian.
- Any linked guardian can view and edit a child's emergency contacts.
- Any linked guardian who registers the child signs that child's waivers.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Brief written (2026-12-29). No helpers, migrations or tests. Card #38.
- [x] Brief updated (2026-12-29) for the review on pull request 42: child routes stay 404, duplicate helpers and the consent API cell removed, table scope named, rule 30 waits on spec 137.
- [x] Emergency contacts: any linked guardian can view and edit them.
- [x] Second review: Settings cells waiting on the settings ticket, `forbidden` left to spec 137, and a failing new test stops for the owner and its own card.
- [x] Waivers: any linked guardian who registers the child signs that child's waivers. The two waiver matrix rows are removed.

### Changed after approval

### Deferred

- Close-out of rules marked ready for a later ticket.
- Document and signed-URL tests, until the owner answers the document-upload question.
- Settings cells, until the settings ticket lands.
