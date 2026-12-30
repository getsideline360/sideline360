# 160 — Club extras and Sponsor a kid contribution

**Lane:** full — Money (charges, refunds, Stripe), who can read whose data, children's data on registration, and audit of money changes (`docs/rules.md`).

**Card:** #60. Spec folder `specs/160-club-extras`. Branch `160-club-extras`.

**Approval:** brief only. The owner approves this before any code, migration or test. Tests, when approved, are written first by a separate agent. No pull request is opened from this brief branch.

**When:** its own backend slice, built in the last week of January, and live before pilot registration opens.

## What and why

A club can offer optional extras at sign-up and an optional Sponsor a kid contribution to the club's sponsorship fund. Families can skip both. A club can also issue a sponsorship code, through the existing discount-code mechanism, that lowers the registration fee only, including to zero.

Today `main` has one season fee, paid after sign-up (`app.season_fee`, `app.card_payment`, `app.begin_card_payment` in migrations 77–78; `POST /v1/children/:childId/registrations/:registrationId/payments`). There is no discount-code table, no checkout preview, no installment plan, no in-app refund route, no CSV export, and no Finances page. Refunds today are recorded from Stripe (`charge.refunded` in `apps/api/src/payments/webhooks.ts`). ADR 0024: the club is the merchant; card details stay in Stripe.

This slice adds extras, optional custom-name text on an extra, the contribution, the two club switches, the sponsorship-code flag, per-line ledger rows, and the admin reads. It does not rebuild checkout, discounts, installments or refunds. If those pieces are still missing when the build starts, stop and report it.

Names stay apart from the platform's own paid products. Tables, columns, routes and contracts use `club_extra_*` and `sponsorship_*`. The contribution is always called a Sponsor a kid contribution. The product issues no tax receipt and makes no tax or legal claim about it. Family, email and admin screens say **Club extras**.

## Done when

These are the implementation checks. This brief branch does not do them.

- A1. An Org Admin sets, per season, optional extras: name, price, and an optional quantity limit. Extras attach to the season as `organization_id` + `season_id`. Per extra, the admin can turn on a custom-name option, with an added price and a max character count (default 15). The same admin can turn on a Sponsor a kid contribution with preset amounts and a custom amount. Families can skip every extra and the contribution.
- A2. Two club-level switches, Org Admin only, both off until the club turns them on: `club_extras_on` and `sponsorship_contribution_on`. Off hides that block at preview and rejects it at create with 422 `validation_failed`. Launch can open registration with both off.
- A3. The Sponsor a kid contribution has **its own switch**, not the extras switch. A club can take contributions without selling extras, and sell extras without taking contributions. Sponsorship codes ride discount codes and work with either switch off.
- A4. The server prices every extra, any custom-name price, and the contribution. The client never sends a total to charge: only ids, quantities, custom-name flags and text, and the chosen contribution amount. A client-supplied price, line total, subtotal or grand total is 422 `validation_failed`. At preview and at checkout create, the server validates the contribution amount: minimum, maximum, and whole cents. Below minimum, above maximum, or fractional cents is 422 `validation_failed` naming the field, before any Stripe call.
- A5. When custom name is on for a chosen extra, the text is required. The server trims it. Allowed characters are letters, numbers, spaces and basic punctuation (`.`, `,`, `-`, `'`, `&`). Empty text, text longer than that extra's max (default 15), or any other character is 422 `validation_failed` naming the field. The text is untrusted and escaped on every output. The custom name is its own order line directly under its item. It shows under that item in the Sign-ups Club extras column, in the CSV `custom_name` column, and on the receipt. A refund of that extra also refunds its custom-name line.
- A6. A quantity limit is taken in the checkout-create transaction with `UPDATE ... WHERE (quantity_limit IS NULL OR sold_count + qty <= quantity_limit) RETURNING`, the same pattern as discount-code redemption. A retry with the same Idempotency-Key does not take the quantity twice. An unpaid checkout that expires or is cancelled releases the quantity once. The ordinary checkout hold is 30 minutes. If that UPDATE returns no row at Pay, checkout create returns 409 `club_extra_sold_out` with the extra's id and refreshed totals, and makes no charge.
- A7. With the two-installment plan, extras, each custom-name line, and the Sponsor a kid contribution are paid in full with installment 1. Only the registration fee splits. Each extra, each custom-name line, and the contribution is its own ledger line.
- A8. A sponsorship code reduces the registration fee only. It never reduces extras or a custom-name price. Helper text under the code field says a sponsorship code cannot reduce Club extras.
- A9. A refund returns what was paid on that charge, minus that charge's processing fee, minus the non-refundable Sponsor a kid contribution. That hold applies to a full refund and to a partial refund. An amount above the remaining refundable figure is 422 `refund_exceeds_refundable`. On a partial refund the admin picks the lines; the contribution line is never refundable. A refunded extra also refunds its custom-name line. After installment 1 of a two-installment plan, a full refund cancels installment 2.
- A10. A full refund removes the child from the roster and frees the division place. Capacity usage drops by one. Once the waitlist exists, that freed place is available for the next waitlist offer. A full refund also cancels any unpaid second installment.
- A11. A sponsorship code is a kind on the discount code, not a second code system. It can lower the registration fee to any amount, including zero. When the checkout total is zero, checkout skips the card and makes no Stripe call, still records the registration and the signed waivers, and still counts toward division capacity. The same zero-total path still completes, with no Stripe call, while extras are switched off. If extras or a contribution remain after the code, those amounts are still due.
- A12. Only that club's Org Admin manages extras, the contribution switch, and sponsorship codes. Coach, Team Manager and Parent cannot see the sponsorship fund. Cross-tenant access, and any resource the caller must not learn exists, returns 404 `not_found`. Coach, Team Manager, Parent and League Admin who open a refund or extras admin screen see the permission-denied state.
- A13. Extras, custom-name text and the contribution show on the Sign-ups list and in the CSV export. Sign-ups has a Club extras column, with the custom name under its item, and a Has club extras filter. The CSV export uses the rev 1.4 approved columns, including `custom_name`. Finances shows a sponsorship fund total (contributions collected, and sponsorship codes redeemed) and a Club extras summary.
- A14. Confirmation and receipt messages go only to the guardian who registered and paid. Receipts list extras, custom-name text, the contribution, and any sponsorship code. Refund emails state that processing fees are not refunded and, on a full refund, that the Sponsor a kid contribution is kept by the club.
- A15. If installment 2 fails, retries run on day 30, then +1, +3 and +5 days. After the last retry fails, only the Org Admin is alerted. The child stays on the roster and eligibility does not change.
- A16. Team Manager sees no medical information, not even a completion flag. A parent sees only their own children, with no team directory. Families see only their own waitlist position. A reminder goes 12 hours before a waitlist offer expires.
- A17. Fully refunded orders are left out of the bag-order CSV (the extras fulfilment export).
- A18. Deactivate and Reactivate apply only to an extra that already has orders. Deactivating hides it from new sign-ups; existing orders, CSV, receipts and refunds keep it; the admin list shows an Inactive badge and Reactivate. An extra with no orders is removed, not deactivated. Remove offers Undo. Hard delete of an extra that has orders is 409 `club_extra_has_orders`; order lines use FK RESTRICT. No contract change beyond the codes named here.
- A19. If a parent turns on a custom name and types it, then moves between registration steps and comes back, the toggle and the typed name are still there for the rest of that sign-up session. Turning the custom name off and on again keeps the typed text for the session. While off, the name and its price are left out of the summary.
- A20. After Pay, the payment check polls every 2 seconds for 20 seconds, then every 5 seconds up to 2 minutes, on the same attempt and with no new key. After 2 minutes the payment stays `processing`; the webhook and the 15-minute reconciliation settle it. Pay stays disabled while checking, including after 2 minutes. Check status remains, and tapping it shows Checking.
- A21. A refund that returns 409 `payment_processing` rechecks eligibility every 5 seconds for up to 2 minutes and never auto-retries the refund.
- A22. Undo after removing an extra with no orders restores that same extra. If Undo fails, the control is replaced with the failure and Retry. Retry is a client call of the same restore. A second failure tells the Org Admin to add the item again or contact support. Restore is idempotent: the same extra id restored twice returns the restored row.
- A23. Sign-ups CSV and bag-order CSV: Org Admin of that club only. Success is 200 with the file. Unauthenticated is 401. Cross-tenant or a caller who must not see the export is 404 `not_found`. Bad filters are 422 `validation_failed`. A failed export is 500 `internal`. The client keeps the filters, and fully refunded orders stay out of the bag-order CSV.
- A24. Pay stays clickable so the page can check a custom Sponsor a kid amount. Motion and feedback follow the v1.3 approved interaction spec.
- A25. Extras attach to the season: `organization_id` + `season_id`, with a foreign key that keeps both on the same club, and row-level security on `organization_id`. The attachment is named so a nullable `form_id` can be added later without changing the season key. The pilot does not create a registration-form table.
- A26. When built, the backend ships first behind both club switches, both off by default, so pgTAP and API tests land before the screens. Screens follow.

## Out of scope

- Building discount codes, multi-child checkout, installments, in-app refunds, CSV, or Finances if those slices have not landed. This brief names the contracts it needs from them.
- Sibling discounts. Platform billing. Passing processing fees to families.
- Tax receipts, and any tax or legal wording about the contribution.
- A second code system beside discount codes.
- Applying anything to a hosted database.

## What changes

This branch adds only this file.

The later implementation, after approval:

- **Data:** migrations numbered at build time, after the then-current last migration (`101_terms_acceptance` on `main` today). Proposed tables and columns are in the Plan. Every new table joins the persona × table matrix. RLS on, writes only through `app.*` commands.
- **API:** Org Admin setup for extras (including custom name), the contribution, and the two switches. Preview and create accept extra ids, quantities, custom-name flags and text, and a contribution choice. Sign-ups list, CSV and Finances gain the fields in A13. New error codes only where named below.
- **Screens:** the screens and states in the Plan, from the rev 1.4 approved screen set, on phone first and on web (`docs/design.md`, `apps/mobile/src/ui`, `packages/theme`). No new component unless this brief is amended to name it.

## Plan

**Approach.** Price on the server, the same way discounts are priced. Keep extras, custom-name text, the contribution, and sponsorship codes as separate things: extras are sold items with an optional quantity limit and an optional custom-name price; the contribution is an optional amount the family chooses; a sponsorship code is a discount-code flag that lowers the registration fee only. Two club switches, both default off, so registration can open without either block. Each sold extra and the contribution is its own ledger line so a refund can pick lines. A zero total never calls Stripe.

**Depends on, at build time.** Server-priced checkout preview and create; discount-code rows with atomic redemption and release on unpaid expiry; installment 1 and 2; admin refunds that keep the processing fee; Sign-ups list and CSV; a Finances read for Org Admin. Today's pay path charges only `app.season_fee.amount_cents` and refuses a missing fee (`fee_not_owed`). Today's idempotency for pay is the client `attemptId` (`StartPaymentRequest`). Checkout create in this slice uses an Idempotency-Key, matching the later checkout work.

**Switches.** `app.organization.club_extras_on boolean not null default false`. `app.organization.sponsorship_contribution_on boolean not null default false`. Only `fees.manage` writes them. A missing organization row is treated as both off. Turning a switch off does not delete catalog rows or past ledger lines.

**Data (proposed).**

- `app.club_extra` (`id`, `organization_id`, `season_id`, `name`, `price_cents`, `quantity_limit` null = no limit, `sold_count`, `custom_name_allowed boolean not null default false`, `custom_name_price_cents`, `custom_name_max_chars integer not null default 15`, `active boolean not null default true`, `version`, `updated_by_adult_id`, `updated_at`). Attachment is `organization_id` + `season_id`, foreign key to `app.season (id, organization_id)`, same tenant enforced, RLS on `organization_id`. Unique name per club and season. A later nullable `form_id` can be added without changing this season key. No registration-form table in the pilot. `sold_count` never exceeds `quantity_limit` when the limit is set. When `custom_name_allowed` is false, the price and max are unused. Inactive extras stay on past orders and are hidden from new sign-ups.
- `app.sponsorship_contribution_setting` (`season_id` pk, `organization_id`, `preset_cents integer[]`, `allow_custom boolean`, `version`, …). Same season attachment: `organization_id` + `season_id`, same-tenant foreign key, RLS on `organization_id`.
- `app.discount_code` gains `is_sponsorship boolean not null default false`. A sponsorship code uses the same club, season, dates, stack and redemption rules as any other discount code. It applies only to registration-fee lines.
- `app.checkout_line` (`id`, `checkout_id`, `organization_id`, `kind` in `registration_fee` | `club_extra` | `club_extra_custom_name` | `sponsorship_contribution`, `club_extra_id` null, `parent_line_id` null, `quantity`, `custom_name_text` null, `amount_cents`, `refunded_cents`). One line per extra, one custom-name line directly under that extra when the parent turned it on, and one line for the contribution. `club_extra_id` references `app.club_extra` with ON DELETE RESTRICT.
- Quantity take, in the create transaction: `UPDATE app.club_extra SET sold_count = sold_count + $qty WHERE id = $id AND organization_id = $org AND active AND (quantity_limit IS NULL OR sold_count + $qty <= quantity_limit) RETURNING id`. No row because the extra is inactive or sold out: 409 `club_extra_sold_out` with `clubExtraId` and refreshed totals, no charge. Release on unpaid expiry or cancel, once.
- Checkout hold: 30 minutes, same hold the checkout slice uses. Preview takes no hold and does not increment `sold_count`.

**API (proposed).** Exact paths follow the checkout routes that exist at build time. Until then:

- Org Admin, `fees.manage`: list/create/update extras for a season, including Allow custom name (off by default), added price and max characters; deactivate and reactivate only when the extra has orders; remove only when it has no orders; restore after remove; set contribution presets and custom; set the two switches. Stale `expectedVersion` is 409 `edit_conflict` (ADR 0014). Delete of an extra that has orders: 409 `club_extra_has_orders`. Restore of a removed extra uses the same id and is idempotent.
- Family preview and create: `clubExtras: [{ id, quantity, customNameOn, customNameText }]`, `sponsorshipContribution: { presetCents } | { customCents } | null`. The client never sends a total to charge. Unknown extra, inactive extra, extra from another club or season, quantity below 1, custom name on when that extra does not offer it, missing or over-long or disallowed custom-name text, contribution while its switch is off, extras while their switch is off, custom contribution when custom is not allowed, contribution below minimum, above maximum, or not whole cents, or any client price field: 422 `validation_failed` naming the field, before any Stripe call.
- Sponsorship code: entered in the existing discount-code field. It reduces registration-fee lines only. Invalid or expired: the checkout slice's discount error, and the family can continue without it.
- Zero total: create records registration and waivers, redeems the sponsorship code, counts capacity, returns no PaymentIntent, and makes no Stripe call. Card input and the refund-fee disclosure are not required.
- Sign-ups list (`GET /v1/admin/orgs/:orgId/seasons/:seasonId/registrations`, today `registrations.read`) adds extras, the custom name under its item, and the contribution for that registration, plus a Has club extras filter.
- CSV export, Org Admin only, same filters as the list, uses the rev 1.4 approved columns, including `custom_name`. Errors: A23.
- Bag-order CSV (extras fulfilment export), Org Admin only: fully refunded orders are left out. Same error responses as A23.
- Finances, Org Admin only: `sponsorshipFund` with contributions collected and sponsorship codes redeemed, plus a Club extras summary. Coach, Team Manager and Parent: 404 `not_found`.
- Refunds: full and partial refunds keep the contribution line. Partial refund body names line ids. Contribution line id in that list: 422 `validation_failed`. Remaining refundable excludes the contribution and that charge's processing fee. Over remaining refundable: 422 `refund_exceeds_refundable`.
- Cross-tenant and unknown ids: 404 `not_found`. Unauthenticated: 401.

**Installments and retries.** Installment 1 charge = half the registration fee after any sponsorship code (odd cent on the first installment, as the checkout slice defines) plus every extra line, every custom-name line, and the contribution line. Installment 2 is the remaining registration fee only. The installment consent says installment 2 covers the registration balance only. Retry schedule and the Org Admin-only alert after the last failure are A15. This slice does not change roster or eligibility on that failure.

**Refunds and capacity.** Remaining refundable on a charge = amount paid on that charge, minus that charge's processing fee, minus any Sponsor a kid contribution on that charge, minus amounts already refunded. A full refund returns every refundable line, including extras and custom-name lines, and keeps the contribution. A partial refund returns only the lines the admin picks, still never the contribution; the partial cap is the same remaining refundable figure. After installment 1 of a two-installment plan, a full refund cancels installment 2. Registration ended; roster place freed; `app.places_held` drops by one. If a waitlist queue is live, the freed place follows the waitlist rules already in ADR 0032.

**Messages.** Transactional confirmation and receipt go only to the guardian who registered and paid. They list extras, custom-name text, the contribution, and any sponsorship code. They carry no medical details. No tax receipt is sent. A zero-total confirmation says no card was charged and names the sponsorship code.

### Screens and states

Plain-word picture of the rev 1.4 approved screen set. Motion and feedback follow the v1.3 approved interaction spec. No demo names or amounts.

**Admin Club extras setup.** Org Admin only. A Club extras section on the season sign-up setup: list of extras with name, price, optional quantity limit, and Allow custom name (off by default) with its added price and max character count. Add is an inline form. Edit opens a drawer with the same fields, prefilled. An extra with orders shows Deactivate; after deactivate it shows an Inactive badge and Reactivate. An extra with no orders shows Remove, then Undo. Separate controls for the two club switches, the contribution presets, and whether a custom contribution is allowed. Sponsorship codes are created with the existing discount-code list, marked as sponsorship codes, and the list says they cover registration fees only. Empty: no extras yet, with Add. Loading. Error with Retry. A caller who is not that club's Org Admin sees permission denied.

**Family checkout, step 5.** After waivers, an optional Club extras block: each extra with quantity stepper, and, when that extra offers it, an Add custom name toggle next to the extra. Turning it on shows a required, visibly labeled name field with a character counter ("used/max · left", "limit reached", or "too many"). Errors show an icon and the word Error; payment stays blocked until the name is fixed or the toggle is turned off. Parent toggle and text field are large enough to tap; keyboard focus is visible. Below that, if the contribution switch is on: preset chips, Custom, and No contribution. Pay stays clickable so the page can check a custom Sponsor a kid amount. A custom contribution error shows on blur or on Pay and clears when the amount is valid. Skip leaves both blocks empty. Discount-code field with helper text that a sponsorship code goes here and cannot reduce Club extras. States: toggle off; toggle on with empty field; name filled; empty-name error; too-long error; invalid-character error; near limit; at limit; name turned off with text kept; name turned on again with text restored; quantity at maximum; extra sold out; extra sells out at Pay; none selected; some extras and a contribution selected; custom contribution typing, blur error, Pay error, and corrected; loading while preview runs. If the parent leaves step 5 and comes back in the same sign-up session, the custom-name toggle and typed name are still filled in.

**Sponsorship code on checkout.** Applying: the field shows the code being checked. Partial: the registration fee drops; extras and custom-name prices stay; the total updates. Zero total, no extras and no contribution: card fields hide, the screen says no payment is needed, the button completes registration, and no processing-fee line is shown. Invalid or expired: a clear error, the family can correct the code or continue without it, and the total stays unchanged. Removing a code restores the totals and announces that the code was removed. Removing a code from a zero-total order restores the card fields.

**Zero-total confirmation.** Registration summary, sponsorship code applied, payment method shown as sponsorship code with no card charged, amount paid zero. No card receipt details.

**Pay in full and installments.** Order summary lists registration, each extra, the custom-name line directly under its item, and the contribution. Pay in full charges the whole total now. Installments: installment 1 is the first half of the registration fee plus extras, custom-name lines and the contribution, paid in full now; installment 2 is the registration balance only. Consent starts unchecked and names the second amount and date.

**Sign-ups.** Club extras column showing extra names and quantities, with the custom name under its item. Has club extras filter. CSV preview includes a `custom_name` column. Export shows downloading, download started, and download error with Retry; filters stay. Row menu and registration drawer include Issue refund for Org Admin.

**Refund drawer, full.** Lists each paid charge, amount paid, processing fee kept, refundable remainder, extras lines, custom-name lines, and the Sponsor a kid contribution as kept by the club. Confirm step repeats that processing fees are not refunded, that a full refund cancels any unpaid second installment, and that the child will be removed and the place freed. Completed state shows the amount returned and who issued it. The same drawer, confirm and completed states exist for a paid-in-full order and for installment 1 of 2.

**Refund drawer, partial.** Admin picks refundable lines (registration fee, extras and custom-name lines). The contribution line is shown and cannot be picked. Confirm step shows the amount to return. Completed partial refund shows amount returned and amount still refundable.

**Over-cap refund.** If the admin asks for more than remaining refundable, the drawer shows the over-cap error and the most that can be returned. Nothing is sent to Stripe.

**Refund pending and failed.** Pending while Stripe has not finished. Failed: Retry, no second refund on a successful Idempotency-Key replay.

**Finances.** Sponsorship fund total: contributions collected and sponsorship codes redeemed. Club extras summary: extras sold. Org Admin only.

**Emails.** Registration confirmation lists children, programs, Club extras with the custom-name line under its item, contribution, codes and total. Paid-in-full receipt, including the custom-name line under its item. Installment 1 receipt, with the custom-name line under its item, installment 2 amount and date, registration balance only. Installment 2 receipt. Zero-total confirmation and receipt for a sponsorship code. Partial refund email. Full refund email, including the kept Sponsor a kid contribution and, when it applies, that the unpaid second installment was cancelled. One primary action per email. Sent only to the guardian who registered and paid.

**Rules kept**

- **I.** New tables have RLS and join the matrix. Two clubs in every fixture. Cross-tenant 404.
- **II.** No new children's sensitive field. Custom-name text is order data, not a child profile field. Team Manager still sees no medical field or completion flag. Parents still see only their own children.
- **IV.** Switch changes, extra catalog changes, contribution setting changes, quantity take and release, sponsorship-code create, contribution collected, and refunds of extra lines write audit entries. Application roles cannot edit or delete audit rows.
- **V.** Any active linked guardian may add extras or a contribution while registering. Confirmation still goes only to the guardian who registered and paid (A14).
- **VIII.** Card entry stays in Stripe. The club remains the merchant. A zero total makes no Stripe call. The platform does not hold the contribution.
- **IX.** Stripe receives the charge amount and opaque ids, as ADR 0024 already lists. No child data is added to that call. Custom-name text is not sent to Stripe.
- **XI, XIII.** Admin setup and the family block work on a phone-sized screen, with spoken labels. Custom-name text is escaped in the UI.

**Tests first** (separate agent; two clubs). Written before any implementation code:

1. Server pricing: client price or total fields rejected; preview totals match create; custom-name price added only when the toggle is on.
2. Custom name: required when on; trim; default max 15; letters, numbers, spaces and `. , - ' &` only; anything else 422 `validation_failed` naming the field; own order line under its item; shown under that item on Sign-ups, in CSV `custom_name`, and on receipts; escaped on output; refunded with its extra; paid in full with installment 1.
3. Quantity-limit race: two creates for the last remaining quantity; one succeeds; `sold_count` never exceeds the limit; Idempotency-Key replay does not increment twice; unpaid expiry releases once.
4. Installment 1 carries extras, custom-name prices and the contribution in full; installment 2 is registration fee only.
5. Sponsorship code reduces registration fee only; extras and custom-name price unchanged; partial code leaves a card charge; invalid or expired code refused.
6. Full refund returns extra lines and custom-name prices, minus the processing fee, and keeps the contribution; partial refund pays only the lines the admin picked; contribution never refunded on full or partial; over-ask is 422 `refund_exceeds_refundable`.
7. Full refund ends the registration, frees the division place, drops capacity by one, and cancels unpaid installment 2.
8. Sponsorship code to zero with no extras: no Stripe call, registration and waivers recorded, capacity counted; Idempotency-Key replay and concurrent create do not double-complete or double-redeem. Zero registration fee with extras still due still requires a card for the extras.
9. Extras off: preview hides extras; create with extras is 422; a zero sponsorship code still completes with no Stripe call while extras are off.
10. Contribution off: preview hides the contribution; create with a contribution is 422; extras can still be sold if their switch is on.
11. Access matrix: Org Admin of that club can manage and can read the fund; Coach, Team Manager, Parent, and the other club's Org Admin cannot; cross-tenant 404 `not_found`. Team Manager responses still omit medical fields and completion flags. A parent cannot read another family's extras, custom-name text or contribution.
12. Sign-ups list, Has club extras filter, and CSV include extras, custom name under its item, `custom_name`, and the contribution for that club only. The bag-order CSV leaves out fully refunded orders.
13. Confirmation and receipt go only to the guardian who registered and paid. Full-refund email names the kept contribution. Zero-total email names the sponsorship code and no card charge.
14. Deactivate hides an extra with orders from new sign-ups; existing orders keep it; reactivate restores it. An extra with no orders is removed, not deactivated. Restore after remove is idempotent. Delete of an extra with orders is 409 `club_extra_has_orders`. Direct delete is blocked by FK RESTRICT. Sold out at Pay is 409 `club_extra_sold_out` with the extra id and refreshed totals, and no charge. CSV export errors match A23. A custom name typed on step 5 is still there after the parent moves to another step and returns, and after the toggle is turned off and on, in the same session.
15. pgTAP: RLS, grants, audit rows, quantity check constraint, custom-name checks, FK RESTRICT, matrix cells for every new table.
16. Contribution amount at preview and at checkout create: below minimum is 422 `validation_failed` naming the field and makes zero Stripe calls; above maximum is 422 `validation_failed` naming the field and makes zero Stripe calls; fractional cents is 422 `validation_failed` naming the field and makes zero Stripe calls. A client-supplied total is rejected the same way.

### Edge states (rev 1.4)

d-numbers are row labels only. States that belong to another brief are marked there.

| Id | State | This brief |
|---|---|---|
| d01 | Checking a payment | Other brief: checkout payments. Rule kept in A20. |
| d02 | Still checking after 30 seconds | Other brief: checkout payments. Rule kept in A20. |
| d03 | Offline while checking payment | Other brief: checkout payments. Rule kept in A20. |
| d04 | Unresolved after 2 minutes | Other brief: checkout payments. Rule kept in A20. |
| d05 | Checking status after 2 minutes | Other brief: checkout payments. Rule kept in A20. |
| d06 | Waiver PDF viewer | Other brief: registration, not yet written. |
| d07 | Waiver PDF viewer, end reached | Other brief: registration, not yet written. |
| d08 | Waiver PDF viewer, loading | Other brief: registration, not yet written. |
| d09 | Waiver PDF viewer, error | Other brief: registration, not yet written. |
| d10 | Waiver PDF viewer, narrow screen | Other brief: registration, not yet written. |
| d11 | Applying a sponsorship code | A8, A11 |
| d12 | Sponsorship code removed | A8 |
| d13 | Code removed from a zero-total order | A11 |
| d14 | Refunding, full refund | Other brief: checkout refunds. Rule kept in A9, A10. |
| d15 | Refunding, partial refund | Other brief: checkout refunds. Rule kept in A9. |
| d16 | Refund error, payment still processing | Other brief: checkout refunds. 409 `payment_processing`; A21. |
| d17 | Refund timeout, pending | Other brief: checkout refunds. A21. |
| d18 | Remove an item with no orders | A18, A22 |
| d19 | Item with existing orders, Deactivate | A18 |
| d20 | Item deactivated, Reactivate available | A18 |
| d21 | Item reactivated | A18 |
| d22 | Undo removal failed | A22 |
| d23 | Undo removal failed a second time | A22 |
| d24 | Edit club extra, prefilled drawer | A1 |
| d25 | Edit club extra, save error | A1; 409 `edit_conflict` or 422 `validation_failed` |
| d26 | Club extra toggle error | A2; 409 `edit_conflict` or 422 `validation_failed` |
| d27 | Club extra at quantity maximum | A6 |
| d28 | Club extra sold out | A6 |
| d29 | Club extra sells out at Pay | A6; 409 `club_extra_sold_out` |
| d30 | Custom Sponsor a kid amount, typing | A1, A4 |
| d31 | Custom Sponsor a kid amount, error on blur | A4, A24; 422 `validation_failed` |
| d32 | Custom Sponsor a kid amount, error on Pay | A4, A24; 422 `validation_failed` |
| d33 | Custom Sponsor a kid amount, error cleared | A4 |
| d34 | CSV export, downloading | A13, A23 |
| d35 | CSV export, download started | A13, A23; 200 |
| d36 | CSV export, error | A23; 401, 404 `not_found`, 422 `validation_failed`, or 500 `internal` |
| d37 | Custom name, near character limit | A5 |
| d38 | Custom name, character limit reached | A5 |
| d39 | Custom name turned off, text kept for session | A19 |
| d40 | Custom name turned on again, text restored | A19 |

**Security review.** Checks: server-only prices; quantity take is atomic; custom-name text trimmed, length-checked, character-checked, escaped on output, not logged; extras with orders cannot be deleted; sponsorship code cannot reduce extras; zero total makes no Stripe call; contribution never refunded on full or partial; fund hidden from Coach, Team Manager and Parent; cross-tenant 404; no card data; no child data or custom-name text added to Stripe; switches default off; names use `club_extra_*` and `sponsorship_*`; no tax-receipt path; audit on money and switch changes; logs omit personal data.

**`scripts/verify` plan.** This brief: `scripts/verify --quick` (not a full pass). After approval: tests first, build, security review, then one full `scripts/verify`. `VERIFY_E2E=0` is not a pass. Report the tier that ran.

**Rollout.** Owner approves this brief. Discount, checkout, installment and refund slices land first if they are not already on `main`. Implementation writes tests first. The backend ships first behind both club switches, both off by default, so pgTAP and API tests land before the screens. Screens follow. Owner merges. Owner applies migrations. Both switches stay off until a club turns them on. Nothing is applied to staging or production from this brief.

---

<!-- Below this line is the builder's working space. The user doesn't need to review it. -->

## Work log

- [x] Card #60 confirmed on GitHub issues. Board project was not reachable (`scripts/board check`).
- [x] Brief written. No application code, no migration, no tests.
- [x] Custom-name option, sponsorship codes on registration fee only, contribution never refunded, and screen states added.
- [x] Bag-order CSV leaves out refunded orders, with a test.
- [x] Rev 1.3 custom-name line, character rules, deactivate-not-delete, and fully refunded bag-order exclusion.
- [x] Admin Deactivate/Reactivate states, and custom name kept for the sign-up session. No contract change.
- [x] Rev 1.4 edge states d01–d40 mapped; sold-out, Undo restore, and CSV error responses named.
- [x] Contribution amount validated on the server; Pay stays clickable; v1.3 interaction spec named for motion and feedback.
- [x] Season attachment, rev 1.4 CSV columns, and backend-before-screens build order written as rules.
- [ ] Owner approval
- [ ] Tests first, by a separate agent, after approval
- [ ] Implementation
- [ ] Security review
- [ ] Full `scripts/verify`

### Changed after approval

None yet.

### Deferred

- Discount codes, checkout, installments, in-app refunds, CSV and Finances, if those slices are not on `main` at build time.
- Screens, after the backend and its pgTAP and API tests.
