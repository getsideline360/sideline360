/**
 * Oakridge Youth fixtures for the web shell screenshots and checks.
 * Each run writes its own state file and records every ID as soon as it exists.
 * Cleanup deletes only those recorded IDs, in foreign-key order, with triggers
 * left on. Audit rows stay.
 *
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts count
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts setup
 *   SHELL211_STATE=/tmp/shell211-oakridge-<run>.json pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts cleanup
 *   SHELL211_STATE=/tmp/shell211-oakridge-<run>.json pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts email
 *
 * Set SHELL211_FAIL_AFTER to org, admin, or season to stop setup after that step.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Harness, Persona, PHONE, type StackEnv } from "../../../e2e/runner/harness.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const PREFIX = "shell211-oakridge-";
const CLUB_NAME = "Oakridge Youth";

export interface OakridgeState {
  runId: string;
  orgId?: string;
  adminUserId?: string;
  adminEmail?: string;
  seasonId?: string;
  divisionId?: string;
  inviteId?: string;
}

function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (!m) continue;
    let v = m[2] as string;
    if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
    out[m[1] as string] = v;
  }
  return out;
}

function stackStatus(): StackEnv {
  const s = parseEnv(
    execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    }),
  );
  if (
    !s.API_URL ||
    !s.DB_URL ||
    !s.SECRET_KEY ||
    !(s.PUBLISHABLE_KEY ?? s.ANON_KEY) ||
    !s.MAILPIT_URL
  ) {
    throw new Error("local Supabase status is missing a required URL or key name");
  }
  return {
    apiUrl: s.API_URL,
    dbUrl: s.DB_URL,
    secretKey: s.SECRET_KEY,
    publishableKey: (s.PUBLISHABLE_KEY ?? s.ANON_KEY) as string,
    mailpitUrl: s.MAILPIT_URL,
  };
}

function hostIsLocal(value: string): boolean {
  try {
    const host = new URL(value).hostname.replace(/^\[|\]$/g, "");
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

/** Refuse any delete unless every local endpoint is on this machine. */
export function assertLocalStack(stack: StackEnv): void {
  const urls = {
    API_BASE,
    MAILPIT,
    dbUrl: stack.dbUrl,
    apiUrl: stack.apiUrl,
    mailpitUrl: stack.mailpitUrl,
  };
  for (const [name, value] of Object.entries(urls)) {
    if (!hostIsLocal(value)) throw new Error(`${name} is not a localhost address`);
  }
}

async function personaCount(h: Harness): Promise<number> {
  const rows = await h.sql<{ n: string }>(
    "select count(*)::text as n from auth.users where email like '%@example.test'",
  );
  return Number(rows[0]?.n ?? 0);
}

function statePathForRun(runId: string): string {
  return process.env.SHELL211_STATE ?? join("/tmp", `shell211-oakridge-${runId}.json`);
}

function requiredStatePath(): string {
  const path = process.env.SHELL211_STATE ?? process.argv[3];
  if (!path) throw new Error("cleanup and email need SHELL211_STATE or a state file path");
  return path;
}

function loadState(path: string): OakridgeState {
  if (!existsSync(path)) throw new Error(`no Oakridge fixture state at ${path}`);
  return JSON.parse(readFileSync(path, "utf8")) as OakridgeState;
}

function saveState(path: string, state: OakridgeState): void {
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidLiteral(id: string): string {
  if (!UUID.test(id)) throw new Error("fixture id is not a uuid");
  return `'${id}'::uuid`;
}

function failAfter(step: "org" | "admin" | "season"): void {
  if (process.env.SHELL211_FAIL_AFTER === step) {
    throw new Error(`forced failure after ${step}`);
  }
}

async function deleteRecorded(h: Harness, state: OakridgeState): Promise<void> {
  const org = state.orgId ? uuidLiteral(state.orgId) : null;
  const user = state.adminUserId ? uuidLiteral(state.adminUserId) : null;
  if (!org && !user) return;

  const orgDeletes = org
    ? `
    delete from app.notice where organization_id = ${org};
    delete from app.chat_reaction where organization_id = ${org};
    delete from app.chat_mention where organization_id = ${org};
    delete from app.chat_post_history where organization_id = ${org};
    delete from app.chat_report where organization_id = ${org};
    delete from app.chat_post where organization_id = ${org};
    delete from app.chat_room_state where organization_id = ${org};
    delete from app.chat_viewer where team_id in (select id from app.team where organization_id = ${org});
    delete from app.chat_room where organization_id = ${org};
    delete from app.team_event where organization_id = ${org};
    delete from app.team_spot where organization_id = ${org};
    delete from app.team_assignment where organization_id = ${org};
    delete from app.waitlist_entry where organization_id = ${org};
    delete from app.waiver_signature where organization_id = ${org};
    delete from app.season_registration where organization_id = ${org};
    delete from app.fee_mark where organization_id = ${org};
    delete from app.card_payment where organization_id = ${org};
    delete from app.registration_window where organization_id = ${org};
    delete from app.season_waitlist where organization_id = ${org};
    delete from app.season_waiver where organization_id = ${org};
    delete from app.season_questions where organization_id = ${org};
    delete from app.season_fee where organization_id = ${org};
    delete from app.team where organization_id = ${org};
    delete from app.division where organization_id = ${org};
    delete from app.season where organization_id = ${org};
    delete from app.waiver_file where organization_id = ${org};
    delete from app.org_listing where organization_id = ${org};
    delete from app.org_stripe_account where organization_id = ${org};
    delete from app.org_branding where organization_id = ${org};
    delete from app.address_restriction where organization_id = ${org};
    update app.membership set source_invite_id = null where organization_id = ${org};
    delete from app.membership where organization_id = ${org};
    delete from app.admin_invite_contact where organization_id = ${org};
    delete from app.admin_invite where organization_id = ${org};
    delete from app.organization where id = ${org};
    `
    : "";

  // Leave the recorded adult if they still belong to a club this run did not create.
  const userDeletes = user
    ? `
    if not exists (select 1 from app.membership where adult_id = ${user}) then
      delete from app.notice where recipient_adult_id = ${user};
      delete from app.push_registration where adult_id = ${user};
      delete from app.terms_acceptance where adult_id = ${user};
      delete from app.adult_private where adult_id = ${user};
      update app.organization set created_by_adult_id = null where created_by_adult_id = ${user};
      delete from app.adult where id = ${user};
      delete from auth.users where id = ${user};
    end if;
    `
    : "";

  // One statement so require_entry sees the audit insert in the same transaction. Existing audit rows stay.
  await h.sql(`
    do $cleanup$
    begin
      insert into audit.entry (actor_kind, action, actor_display_name)
      values ('system', 'season.deleted', 'shell211 fixture cleanup');
      ${orgDeletes}
      ${userDeletes}
    end
    $cleanup$;
  `);
}

async function setup(h: Harness): Promise<{ path: string; state: OakridgeState }> {
  const runId = randomUUID();
  const path = statePathForRun(runId);
  const state: OakridgeState = { runId };
  saveState(path, state);
  process.stderr.write(`state ${path}\n`);

  const orgId = await h.createOrg(null, CLUB_NAME);
  state.orgId = orgId;
  saveState(path, state);
  failAfter("org");

  const email = h.email(`${PREFIX}sarah`);
  const session = await h.newSession(email);
  state.adminUserId = session.userId;
  state.adminEmail = email;
  saveState(path, state);

  const admin = new Persona(
    email,
    session.userId,
    "Sarah",
    "Jenkins",
    session.accessToken,
    API_BASE,
  );
  const profile = await admin.post("/v1/me/profile", {
    firstName: "Sarah",
    lastName: "Jenkins",
    phone: PHONE,
    isAdult: true,
    ageAttestationVersion: "age18.v1",
  });
  if (profile.status !== 201) throw new Error(`profile setup answered ${profile.status}`);

  const invite = await h.operatorInvite(orgId, "Sarah Jenkins", email);
  state.inviteId = invite.inviteId;
  saveState(path, state);
  const accepted = await h.acceptAdminInvite(admin, invite.token);
  if (accepted.state !== "admin") {
    throw new Error(`first-admin accept answered state ${accepted.state}`);
  }
  failAfter("admin");

  const today = await h.orgToday(admin, orgId);
  const year = today.slice(0, 4);
  const season = await h.createSeason(admin, orgId, {
    name: `Fall ${year}`,
    startDate: `${year}-08-03`,
    endDate: `${year}-11-14`,
    ageAsOf: `${year}-08-01`,
  });
  state.seasonId = season.id;
  saveState(path, state);
  failAfter("season");

  const division = await h.addDivision(admin, orgId, season.id, {
    name: "Juniors",
    rangeFrom: 3,
    rangeTo: 4,
  });
  state.divisionId = division.id;
  saveState(path, state);
  return { path, state };
}

async function main(): Promise<void> {
  const cmd = process.argv[2];
  const stack = stackStatus();
  assertLocalStack(stack);
  const h = new Harness(stack, API_BASE, stack.dbUrl);
  try {
    switch (cmd) {
      case "count": {
        const n = await personaCount(h);
        process.stdout.write(`${n}\n`);
        break;
      }
      case "setup": {
        const { path, state } = await setup(h);
        process.stdout.write(
          `${JSON.stringify({ statePath: path, orgId: state.orgId, seasonId: state.seasonId })}\n`,
        );
        break;
      }
      case "cleanup": {
        const path = requiredStatePath();
        await deleteRecorded(h, loadState(path));
        process.stdout.write("cleaned\n");
        break;
      }
      case "email": {
        const state = loadState(requiredStatePath());
        if (!state.adminEmail) throw new Error("fixture state has no admin email");
        process.stdout.write(`${state.adminEmail}\n`);
        break;
      }
      default:
        throw new Error("usage: count | setup | cleanup <state> | email <state>");
    }
  } finally {
    await h.close();
  }
}

await main();
