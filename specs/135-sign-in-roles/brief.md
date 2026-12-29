# 135 — Sign in, join a club, and switch among held roles

**Lane:** full — sign-in, roles, and who can open whose screens

## What and why

A person can sign in with an email code, Apple, or Google; open a club’s join link and see that club’s colours; and switch only among the roles they hold. Card #35. The private board could not be reached from this run, so `scripts/board start` was skipped (`docs/board.md` step 6).

This brief is the only change. No app code is written until Juder approves it.

## Done when

- A1. Sign-in offers email OTP, and Apple or Google when that build can show them (`apps/mobile/src/app/(auth)/sign-in.tsx`, `src/auth/providers.ts`).
- A2. `/join/:slug` loads `GET /v1/public/orgs/:slug/branding` and themes the signed-out screens. The payload matches `example-workspace-branding.json`.
- A3. After sign-in, each held role gets its own tab shell. Parent keeps the family tabs. Coach, Team Mom, and Org Admin use the shells in ticket MOB-2. League Admin stays off the pilot switcher.
- A4. The profile menu lists only roles from `GET /v1/me/workspaces`, with an Organizations section and badge counts.
- A5. A deep link calls `POST /v1/me/deep-links/resolve` before any target data is shown. If the user holds the role, the app switches and shows the toast. Otherwise it shows Permission-Denied and a way Home.
- A6. Permission-Denied uses the 403 `forbidden` shape: `{ "error": { "code": "forbidden", "message": "You don't have access to this page." } }`. Existing 403 codes `not_managing` and `not_admin` use the same screen.

## Out of scope

- Payments, waitlist, and the “division full” state.
- Web app work.
- Shipping mock data as final logic.

## What changes

- **API (when BE-2 and BE-3 land):** `GET /v1/public/orgs/:slug/branding`, `GET /v1/me/workspaces`, `POST /v1/me/deep-links/resolve`. See uploaded `02-api-contracts.md` sections 2 and 4, and `screen-specs-v1.md` S-01, S-04, and section 3.
- **Until those land:** the build uses mocks shaped exactly like the contract, isolated behind a data layer named `workspacesApi` (or the same idea with that name in the file). That layer is swapped for the real endpoints. It is never shipped as final logic.
- **Screens today:** family tabs are Home, Schedule, Chat, Family, and Teams for a coach (`apps/mobile/src/app/(tabs)/_layout.tsx`). Admin mode is a separate bar (`AdminTabBar`). There is no role switcher and no `/join/:slug` route. Incoming links today cover invite, registration, and magic link (`packages/contracts/src/links.ts`).
- **Consent:** SMS and push stay off until the person turns them on.

## Open questions

Juder must answer these before code starts:

1. Confirm the pilot role list: family access, Org Admin, Coach, Team Mom. League Admin stays hidden.
2. After a role switch, does every role land on For You, including Team Mom?
3. Is the Organizations section approved for people who belong to more than one club?
4. Deep link: auto-switch with a toast when the user holds the role, otherwise Permission-Denied with Home. Confirm that this is the rule.
5. Join link path: `/join/:slug` with public branding, or the existing invite-token links?
6. Apple and Google: reuse the 059 provider path, or wait for any remaining client IDs?
7. Where does the role switcher live: header “[Role]”, profile menu, or both?

## Plan

- Approach: keep email OTP. Add Apple and Google through the existing provider modules. Theme the join link from public branding. Drive tabs and the switcher from `GET /v1/me/workspaces`. Resolve deep links before fetch. Show Permission-Denied on 403 `forbidden`, `not_managing`, and `not_admin`.
- Not building: payments, waitlist, web, Platform Owner mobile screens, Treasurer.
- Data: no new tables in this mobile brief. Client state is the selected organization and role, cleared on switch.
- Rules: I and V (roles and sign-in); VI and VII (no SMS or push default on); II (no child data on the denied screen).
- Tests written before code: held-role list only; hidden League Admin; deep link with and without the role; 403 body shows no child, team, or club data; mocks match the contract field for field.

---

## Work log

- [x] Brief only. No app code.

### Changed after approval

### Deferred

- Code waits for Juder’s approval and for BE-2 / BE-3, or the named mock layer until those land.
