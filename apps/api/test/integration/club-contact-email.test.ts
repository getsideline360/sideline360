// areas: admin, registration
/**
 * 185 A3–A4, A8–A9: Org Admin GET/PUT /v1/admin/orgs/:orgId/contact-email, the season-open gate,
 * and that the email stays off branding, workspaces, and org detail for callers without staff.manage.
 * Tests-first: the routes and the gate do not exist yet. No forbidden code.
 */
import { randomUUID } from "node:crypto";
import { API_ERROR_CODES, SeasonDetail } from "@sm/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor, World } from "./_harness.js";
import { setUpLeagueAdmin } from "./_league-util.js";
import { officeWorld } from "./_office.js";
import { regWorld, windowUrl } from "./_registration-util.js";
import {
  acceptAs,
  coachUser,
  expectError,
  newAdminOrg,
  parsed,
  tokenFromAdminInviteUrl,
} from "./_util.js";
import { createWorld } from "./setup.js";

let w: World;
beforeAll(async () => {
  w = await createWorld();
});
afterAll(async () => {
  await w.close();
});

const T34G = "3rd–4th Gold";
const emailUrl = (orgId: string) => `/v1/admin/orgs/${orgId}/contact-email`;

function bodyHasContactEmail(body: unknown): boolean {
  const text = JSON.stringify(body);
  return (
    text.includes('"contactEmail"') ||
    text.includes('"contact_email"') ||
    text.includes('"clubEmail"')
  );
}

function errorCode(body: unknown): string | undefined {
  return (body as { error?: { code?: string } }).error?.code;
}

async function putEmail(
  actor: Actor,
  orgId: string,
  contactEmail: string,
  opts: { expectedContactEmail?: string | null; idempotencyKey?: string | null } = {},
) {
  const expectedContactEmail = opts.expectedContactEmail ?? null;
  const key = opts.idempotencyKey === undefined ? randomUUID() : opts.idempotencyKey;
  return actor.put(
    emailUrl(orgId),
    { contactEmail, expectedContactEmail },
    key === null ? {} : { headers: { "Idempotency-Key": key } },
  );
}

describe("[185 A4] Org Admin reads and sets the club contact email", () => {
  it("GET returns contactEmail null on a new club; PUT with Idempotency-Key sets it", async () => {
    const a = await newAdminOrg(w, "ce-set");
    const got = await a.admin.get(emailUrl(a.org.orgId));
    expect(got.status, JSON.stringify(got.body)).toBe(200);
    expect(got.body).toEqual({ contactEmail: null });
    const put = await putEmail(a.admin, a.org.orgId, "Club-A@Example.TEST");
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    expect(put.body).toEqual({ contactEmail: "club-a@example.test" });
    const again = await a.admin.get(emailUrl(a.org.orgId));
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ contactEmail: "club-a@example.test" });
  });

  it("PUT without Idempotency-Key is 422 validation_failed and writes nothing", async () => {
    const a = await newAdminOrg(w, "ce-nokey");
    expectError(
      await putEmail(a.admin, a.org.orgId, "club@example.test", { idempotencyKey: null }),
      422,
      "validation_failed",
    );
    const got = await a.admin.get(emailUrl(a.org.orgId));
    expect(got.status, JSON.stringify(got.body)).toBe(200);
    expect(got.body).toEqual({ contactEmail: null });
  });

  it("a replay of the same Idempotency-Key returns the same result", async () => {
    const a = await newAdminOrg(w, "ce-replay");
    const key = randomUUID();
    const first = await putEmail(a.admin, a.org.orgId, "replay@example.test", {
      idempotencyKey: key,
    });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    const second = await putEmail(a.admin, a.org.orgId, "replay@example.test", {
      expectedContactEmail: "replay@example.test",
      idempotencyKey: key,
    });
    expect(second.status, JSON.stringify(second.body)).toBe(200);
    expect(second.body).toEqual(first.body);
  });

  it("a stale retry is 409 edit_conflict and GET still holds the newer value", async () => {
    const a = await newAdminOrg(w, "ce-stale");
    const key = randomUUID();
    const first = await putEmail(a.admin, a.org.orgId, "club-a@example.test", {
      idempotencyKey: key,
    });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(
      (
        await putEmail(a.admin, a.org.orgId, "club-b@example.test", {
          expectedContactEmail: "club-a@example.test",
        })
      ).status,
    ).toBe(200);
    expectError(
      await putEmail(a.admin, a.org.orgId, "club-a@example.test", { idempotencyKey: key }),
      409,
      "edit_conflict",
    );
    const got = await a.admin.get(emailUrl(a.org.orgId));
    expect(got.status).toBe(200);
    expect(got.body).toEqual({ contactEmail: "club-b@example.test" });
  });

  it("a reused Idempotency-Key with a different body and a stale expected is 409 edit_conflict", async () => {
    const a = await newAdminOrg(w, "ce-keystale");
    const key = randomUUID();
    expect(
      (await putEmail(a.admin, a.org.orgId, "first@example.test", { idempotencyKey: key })).status,
    ).toBe(200);
    expectError(
      await putEmail(a.admin, a.org.orgId, "other@example.test", { idempotencyKey: key }),
      409,
      "edit_conflict",
    );
    const got = await a.admin.get(emailUrl(a.org.orgId));
    expect(got.body).toEqual({ contactEmail: "first@example.test" });
  });

  it("a malformed or over-length address is 422 validation_failed", async () => {
    const a = await newAdminOrg(w, "ce-bad");
    expectError(await putEmail(a.admin, a.org.orgId, "not-an-email"), 422, "validation_failed");
    expectError(
      await putEmail(a.admin, a.org.orgId, `aa@b.${"c".repeat(250)}`),
      422,
      "validation_failed",
    );
  });

  it("clearing to null or empty is 422 validation_failed", async () => {
    const a = await newAdminOrg(w, "ce-clear");
    expect((await putEmail(a.admin, a.org.orgId, "keep@example.test")).status).toBe(200);
    expectError(
      await putEmail(a.admin, a.org.orgId, "", { expectedContactEmail: "keep@example.test" }),
      422,
      "validation_failed",
    );
    const cleared = await a.admin.put(
      emailUrl(a.org.orgId),
      { contactEmail: null, expectedContactEmail: "keep@example.test" },
      { headers: { "Idempotency-Key": randomUUID() } },
    );
    expectError(cleared, 422, "validation_failed");
    const got = await a.admin.get(emailUrl(a.org.orgId));
    expect(got.status, JSON.stringify(got.body)).toBe(200);
    expect(got.body).toEqual({ contactEmail: "keep@example.test" });
  });
});

describe("[185 A9] callers without staff.manage get 404, never forbidden", () => {
  it("unauthenticated GET and PUT are 401", async () => {
    const a = await newAdminOrg(w, "ce-anon");
    expect((await a.admin.get(emailUrl(a.org.orgId))).status).toBe(200);
    expectError(await a.admin.get(emailUrl(a.org.orgId), { token: null }), 401, "unauthenticated");
    expectError(
      await a.admin.put(
        emailUrl(a.org.orgId),
        { contactEmail: "club@example.test", expectedContactEmail: null },
        { token: null, headers: { "Idempotency-Key": randomUUID() } },
      ),
      401,
      "unauthenticated",
    );
  });

  it("another club and an unknown id are 404 not_found", async () => {
    const a = await newAdminOrg(w, "ce-xa");
    const b = await newAdminOrg(w, "ce-xb");
    expect((await a.admin.get(emailUrl(a.org.orgId))).status).toBe(200);
    expectError(await a.admin.get(emailUrl(b.org.orgId)), 404, "not_found");
    expectError(await putEmail(a.admin, b.org.orgId, "cross@example.test"), 404, "not_found");
    expectError(await a.admin.get(emailUrl(randomUUID())), 404, "not_found");
    expectError(await putEmail(a.admin, randomUUID(), "cross@example.test"), 404, "not_found");
  });

  it("registrar, treasurer, coach, team manager, team mom, guardian and league admin get 404", async () => {
    const sw = await officeWorld(w, "ce-deny");
    expect((await sw.admin.get(emailUrl(sw.org.orgId))).status).toBe(200);
    const coach = await coachUser(w, sw.admin, sw, sw.team[T34G] as string, "head", "ce-coach");
    const guardian = await w.signIn("ce-guard");
    await w.createChild(guardian, { firstName: "Pat" });
    const leagueAdmin = await w.signIn("ce-league");
    await setUpLeagueAdmin(w, leagueAdmin, sw.org.leagueId, "League Admin");

    await w.sql(
      `select ops.define_role(r.key, r.label, r.plural_label, r.description, r.scope, true,
                              r.head_label, r.assistant_label, r.sort_order,
                              array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key))
         from app.role r where r.key = 'team_manager'`,
    );
    const manager = await w.signIn("ce-tm");
    const mom = await w.signIn("ce-mom");
    try {
      const tmInvite = await sw.admin.post(`/v1/admin/orgs/${sw.org.orgId}/invites`, {
        id: randomUUID(),
        inviteeName: "Team Holder",
        contact: { kind: "email", value: manager.email },
        roleKey: "team_manager",
        teamId: sw.team[T34G],
      });
      expect(tmInvite.status, JSON.stringify(tmInvite.body)).toBe(201);
      expect(
        await acceptAs(
          manager,
          tokenFromAdminInviteUrl((tmInvite.body as { inviteUrl: string }).inviteUrl),
        ),
      ).toBe("staff");
      const momInvite = await sw.admin.post(`/v1/admin/orgs/${sw.org.orgId}/invites`, {
        id: randomUUID(),
        inviteeName: "Team Mom",
        contact: { kind: "email", value: mom.email },
        roleKey: "team_mom",
        teamId: sw.team[T34G],
      });
      expect(momInvite.status, JSON.stringify(momInvite.body)).toBe(201);
      expect(
        await acceptAs(
          mom,
          tokenFromAdminInviteUrl((momInvite.body as { inviteUrl: string }).inviteUrl),
        ),
      ).toBe("staff");

      const callers: Actor[] = [
        sw.priya.actor,
        sw.tom.actor,
        coach.coach,
        manager,
        mom,
        guardian,
        leagueAdmin,
      ];
      for (const who of callers) {
        const get = await who.get(emailUrl(sw.org.orgId));
        expectError(get, 404, "not_found");
        expect(errorCode(get.body)).not.toBe("forbidden");
        const put = await putEmail(who, sw.org.orgId, "denied@example.test");
        expectError(put, 404, "not_found");
        expect(errorCode(put.body)).not.toBe("forbidden");
      }
    } finally {
      await w.sql(
        `select ops.define_role(r.key, r.label, r.plural_label, r.description, r.scope, false,
                                r.head_label, r.assistant_label, r.sort_order,
                                array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key))
           from app.role r where r.key = 'team_manager'`,
      );
    }
  });
});

describe("[185 A3] opening a season needs a contact email", () => {
  it("POST .../registration/open is 422 club_contact_email_required when the email is null, and succeeds after it is set", async () => {
    const rw = await regWorld(w, "ce-open");
    const refused = await rw.admin.post(`${windowUrl(rw.org.orgId, rw.seasonId)}/open`, {
      expectedVersion: null,
      closeDate: null,
    });
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect(errorCode(refused.body)).toBe("club_contact_email_required");
    expect(errorCode(refused.body)).not.toBe("forbidden");
    expect((await putEmail(rw.admin, rw.org.orgId, "open@example.test")).status).toBe(200);
    const opened = parsed(
      await rw.admin.post(`${windowUrl(rw.org.orgId, rw.seasonId)}/open`, {
        expectedVersion: null,
        closeDate: null,
      }),
      200,
      SeasonDetail,
    );
    expect(opened.registration?.state).toBe("open");
  });

  it("a season that is already open stays open when the email is later null", async () => {
    const rw = await regWorld(w, "ce-stay");
    expect((await putEmail(rw.admin, rw.org.orgId, "stay@example.test")).status).toBe(200);
    parsed(
      await rw.admin.post(`${windowUrl(rw.org.orgId, rw.seasonId)}/open`, {
        expectedVersion: null,
        closeDate: null,
      }),
      200,
      SeasonDetail,
    );
    await w.sql(`update app.organization set contact_email = null where id = $1`, [rw.org.orgId]);
    const page = parsed(
      await rw.admin.get(`/v1/admin/orgs/${rw.org.orgId}/seasons/${rw.seasonId}`),
      200,
      SeasonDetail,
    );
    expect(page.registration?.state).toBe("open");
  });
});

describe("[185 A8] branding, workspaces and org detail omit the email", () => {
  it("existing routes, including org detail for non-admins, have no contact email", async () => {
    const sw = await officeWorld(w, "ce-hide");
    expect((await putEmail(sw.admin, sw.org.orgId, "hidden@example.test")).status).toBe(200);

    const registrarDetail = await sw.priya.actor.get(`/v1/admin/orgs/${sw.org.orgId}`);
    expect(registrarDetail.status, JSON.stringify(registrarDetail.body)).toBe(200);
    expect(bodyHasContactEmail(registrarDetail.body)).toBe(false);
    expect(JSON.stringify(registrarDetail.body)).not.toContain("hidden@example.test");

    const listed = await sw.admin.get("/v1/admin/orgs");
    expect(listed.status, JSON.stringify(listed.body)).toBe(200);
    expect(bodyHasContactEmail(listed.body)).toBe(false);
    expect(JSON.stringify(listed.body)).not.toContain("hidden@example.test");

    const me = await sw.admin.get("/v1/me");
    expect(me.status, JSON.stringify(me.body)).toBe(200);
    expect(bodyHasContactEmail(me.body)).toBe(false);
    expect(JSON.stringify(me.body)).not.toContain("hidden@example.test");

    const club = await sw.priya.actor.get(`/v1/clubs/orgs/${sw.org.orgId}`);
    expect(bodyHasContactEmail(club.body)).toBe(false);
    expect(JSON.stringify(club.body)).not.toContain("hidden@example.test");
  });

  it("API_ERROR_CODES does not include forbidden", () => {
    expect(API_ERROR_CODES).not.toContain("forbidden");
  });
});
