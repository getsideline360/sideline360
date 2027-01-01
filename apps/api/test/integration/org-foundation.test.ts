// areas: admin, staff
/**
 * 136 BE-1 A8: existing org routes still succeed, hide the other tenant as 404 not_found, refuse
 * unauthenticated callers, and do not start returning slug or branding. GET /v1/roles includes
 * team_manager. Direct SQL as authenticated cannot read app.org_branding. No forbidden code.
 */
import { randomUUID } from "node:crypto";
import { API_ERROR_CODES, MeResponse, OrgDetail, OrgsResponse, RolesResponse } from "@sm/contracts";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor, World } from "./_harness.js";
import { setUpLeagueAdmin } from "./_league-util.js";
import { officeWorld } from "./_office.js";
import {
  acceptAs,
  coachUser,
  expectError,
  newAdminOrg,
  parsed,
  staffWorld,
  tokenFromAdminInviteUrl,
} from "./_util.js";
import { createWorld, readStackEnv } from "./setup.js";

let w: World;
let db: postgres.Sql;
beforeAll(async () => {
  w = await createWorld();
  db = postgres(readStackEnv().dbUrl, { max: 1, prepare: false, onnotice: () => {} });
});
afterAll(async () => {
  await db.end();
  await w.close();
});

const T34G = "3rd–4th Gold";

function jsonHasForbiddenKeys(body: unknown): string[] {
  const text = JSON.stringify(body);
  return ["slug", "passFeeToFamily", "branding", "logoPath", "logo_path"].filter((k) =>
    text.includes(`"${k}"`),
  );
}

async function brandingReadAs(actor: Actor): Promise<string> {
  const claims = JSON.stringify({
    sub: actor.userId,
    role: "authenticated",
    session_id: actor.sessionId,
    aal: "aal1",
  });
  try {
    await db.begin(async (tx) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      await tx`set local role authenticated`;
      await tx`select count(*) from app.org_branding`;
    });
    return "allowed";
  } catch (err) {
    const code = (err as { code?: string }).code;
    return code ?? "error";
  }
}

describe("[136 A8] org routes stay on the current body and hide other tenants", () => {
  it("org A admin GET /v1/admin/orgs and GET /v1/admin/orgs/:orgId are 200 with id, name, league and no slug or branding", async () => {
    const a = await newAdminOrg(w, "of-a");
    const list = parsed(await a.admin.get("/v1/admin/orgs"), 200, OrgsResponse);
    expect(list.orgs.some((o) => o.id === a.org.orgId)).toBe(true);
    const mine = list.orgs.find((o) => o.id === a.org.orgId);
    expect(mine).toMatchObject({ id: a.org.orgId, name: a.org.orgName });
    expect(jsonHasForbiddenKeys(list)).toEqual([]);
    const detail = parsed(await a.admin.get(`/v1/admin/orgs/${a.org.orgId}`), 200, OrgDetail);
    expect(detail).toMatchObject({ id: a.org.orgId, name: a.org.orgName });
    expect(jsonHasForbiddenKeys(detail)).toEqual([]);
  });

  it("org A admin on org B and a guessed id are 404 not_found", async () => {
    const a = await newAdminOrg(w, "of-xa");
    const b = await newAdminOrg(w, "of-xb");
    expectError(await a.admin.get(`/v1/admin/orgs/${b.org.orgId}`), 404, "not_found");
    expectError(await a.admin.get(`/v1/admin/orgs/${randomUUID()}`), 404, "not_found");
  });

  it("unauthenticated org list and detail are 401", async () => {
    const a = await newAdminOrg(w, "of-anon");
    expectError(await a.admin.get("/v1/admin/orgs", { token: null }), 401, "unauthenticated");
    expectError(
      await a.admin.get(`/v1/admin/orgs/${a.org.orgId}`, { token: null }),
      401,
      "unauthenticated",
    );
  });
});

describe("[136 A8] each role", () => {
  it("coach GET /v1/me and GET /v1/teams still work; parent family routes still work", async () => {
    const sw = await staffWorld(w, "of-coach");
    const coach = await coachUser(w, sw.admin, sw, sw.team[T34G] as string, "head", "of-coach");
    expect(parsed(await coach.coach.get("/v1/me"), 200, MeResponse).authUserId).toBe(
      coach.coach.userId,
    );
    expect((await coach.coach.get("/v1/teams")).status).toBe(200);
    const parent = await w.signIn("of-parent");
    await w.createChild(parent, { firstName: "Kid" });
    expect((await parent.get("/v1/children")).status).toBe(200);
    expect((await parent.get("/v1/family/needs-you")).status).toBe(200);
  });

  it("GET /v1/roles includes team_manager with label Team Manager, invitable false, sort 25", async () => {
    const { admin } = await newAdminOrg(w, "of-roles");
    const { roles } = parsed(await admin.get("/v1/roles"), 200, RolesResponse);
    const tm = roles.find((r) => r.key === "team_manager");
    expect(tm).toMatchObject({
      label: "Team Manager",
      pluralLabel: "Team Managers",
      invitable: false,
      sortOrder: 25,
      scope: "team",
    });
    expect(tm?.permissions).not.toContain("own_team_emergency.read");
  });

  it("coach, guardian and league admin get 404 on org admin routes; registrar and treasurer keep today's org-page read and still cannot open another club", async () => {
    const sw = await officeWorld(w, "of-deny");
    const other = await newAdminOrg(w, "of-other");
    const coach = await coachUser(w, sw.admin, sw, sw.team[T34G] as string, "head", "of-deny-c");
    const guardian = await w.signIn("of-guard");
    await w.createChild(guardian, { firstName: "Pat" });
    const leagueAdmin = await w.signIn("of-league");
    await setUpLeagueAdmin(w, leagueAdmin, sw.org.leagueId, "League Admin");
    for (const who of [coach.coach, guardian, leagueAdmin]) {
      expectError(await who.get(`/v1/admin/orgs/${sw.org.orgId}`), 404, "not_found");
      expectError(await who.get(`/v1/admin/orgs/${other.org.orgId}`), 404, "not_found");
    }
    for (const who of [sw.priya.actor, sw.tom.actor]) {
      expect((await who.get(`/v1/admin/orgs/${sw.org.orgId}`)).status).toBe(200);
      expectError(await who.get(`/v1/admin/orgs/${other.org.orgId}`), 404, "not_found");
    }
  });

  it("a Team Manager holder gets 404 on the org admin routes", async () => {
    const sw = await staffWorld(w, "of-tm");
    const seeded = await w.sql<{ key: string }>("select key from app.role where key = $1", [
      "team_manager",
    ]);
    expect(seeded).toHaveLength(1);
    await w.sql(
      `select ops.define_role(r.key, r.label, r.plural_label, r.description, r.scope, true,
                              r.head_label, r.assistant_label, r.sort_order,
                              array(select rp.permission_key from app.role_permission rp where rp.role_key = r.key))
         from app.role r where r.key = 'team_manager'`,
    );
    const holder = await w.signIn("of-tm-holder");
    try {
      const created = await sw.admin.post(`/v1/admin/orgs/${sw.org.orgId}/invites`, {
        id: randomUUID(),
        inviteeName: "Team Holder",
        contact: { kind: "email", value: holder.email },
        roleKey: "team_manager",
        teamId: sw.team[T34G],
      });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const token = tokenFromAdminInviteUrl((created.body as { inviteUrl: string }).inviteUrl);
      expect(await acceptAs(holder, token)).toBe("staff");
      expectError(await holder.get(`/v1/admin/orgs/${sw.org.orgId}`), 404, "not_found");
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

describe("[136 A8] branding stays off the API and closed in SQL", () => {
  it("public branding by slug is still 404", async () => {
    const a = await newAdminOrg(w, "of-pub");
    expectError(await a.admin.get("/v1/public/clubs/oakridge-youth/branding"), 404, "not_found");
    expectError(await a.admin.get("/v1/clubs/oakridge-youth/branding"), 404, "not_found");
  });

  it("direct SQL as authenticated cannot read app.org_branding", async () => {
    const a = await newAdminOrg(w, "of-sql");
    expect(await brandingReadAs(a.admin)).toBe("42501");
  });

  it("BE-1 does not add forbidden to API_ERROR_CODES", () => {
    expect(API_ERROR_CODES).not.toContain("forbidden");
  });

  it("an admin invite for team_manager is refused while invitable is false", async () => {
    const sw = await staffWorld(w, "of-inv");
    const { roles } = parsed(await sw.admin.get("/v1/roles"), 200, RolesResponse);
    expect(roles.find((r) => r.key === "team_manager")?.invitable).toBe(false);
    const invitee = await w.signIn("of-inv-who");
    expectError(
      await sw.admin.post(`/v1/admin/orgs/${sw.org.orgId}/invites`, {
        id: randomUUID(),
        inviteeName: "Not Yet",
        contact: { kind: "email", value: invitee.email },
        roleKey: "team_manager",
        teamId: sw.team[T34G],
      }),
      422,
      "validation_failed",
    );
  });
});
