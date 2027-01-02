/**
 * Oakridge Youth fixtures for the web shell screenshots and checks.
 * Records the IDs it creates and deletes only those rows, in foreign-key order,
 * with triggers left on. A start-of-run sweep matches only the unique email
 * prefix below, and only inside clubs this fixture created. Audit rows stay.
 *
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts count
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts keeper
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts setup
 *   pnpm exec tsx apps/web/e2e/oakridge-fixtures.ts cleanup
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Harness, type StackEnv } from "../../../e2e/runner/harness.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const PREFIX = "shell211-oakridge-";
const KEEP_PREFIX = "shell211-keep-";
const CLUB_NAME = "Oakridge Youth";
const STATE_PATH = "/tmp/shell211-oakridge.json";

export interface OakridgeState {
  orgId: string;
  adminUserId: string;
  adminEmail: string;
  seasonId: string;
  divisionId: string;
  inviteId: string;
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

function loadState(): OakridgeState | null {
  if (!existsSync(STATE_PATH)) return null;
  return JSON.parse(readFileSync(STATE_PATH, "utf8")) as OakridgeState;
}

function saveState(state: OakridgeState): void {
  writeFileSync(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`);
}

async function idsForPrefix(
  h: Harness,
  prefix: string,
): Promise<{ userIds: string[]; orgIds: string[] }> {
  const users = await h.sql<{ id: string }>("select id from auth.users where email like $1", [
    `${prefix}%@example.test`,
  ]);
  const userIds = users.map((row) => row.id);
  if (userIds.length === 0) return { userIds, orgIds: [] };
  const orgs = await h.sql<{ id: string }>(
    `select distinct o.id
       from app.organization o
       join app.membership m on m.organization_id = o.id
      where o.name = $1
        and m.adult_id = any($2::uuid[])`,
    [CLUB_NAME, userIds],
  );
  const created = await h.sql<{ id: string }>(
    `select o.id
       from app.organization o
      where o.name = $1
        and o.created_by_adult_id = any($2::uuid[])`,
    [CLUB_NAME, userIds],
  );
  const orgIds = [...new Set([...orgs, ...created].map((row) => row.id))];
  return { userIds, orgIds };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidList(ids: string[]): string {
  for (const id of ids) {
    if (!UUID.test(id)) throw new Error("fixture id is not a uuid");
  }
  return ids.map((id) => `'${id}'::uuid`).join(", ");
}

async function deleteRecorded(
  h: Harness,
  ids: { userIds: string[]; orgIds: string[] },
): Promise<void> {
  if (ids.userIds.length === 0 && ids.orgIds.length === 0) return;
  const org = ids.orgIds.length > 0 ? uuidList(ids.orgIds) : null;
  const users = ids.userIds.length > 0 ? uuidList(ids.userIds) : null;
  const orgDeletes = org
    ? `
    delete from app.notice where organization_id in (${org});
    delete from app.chat_reaction where organization_id in (${org});
    delete from app.chat_mention where organization_id in (${org});
    delete from app.chat_post_history where organization_id in (${org});
    delete from app.chat_report where organization_id in (${org});
    delete from app.chat_post where organization_id in (${org});
    delete from app.chat_room_state where organization_id in (${org});
    delete from app.chat_viewer where team_id in (select id from app.team where organization_id in (${org}));
    delete from app.chat_room where organization_id in (${org});
    delete from app.team_event where organization_id in (${org});
    delete from app.team_spot where organization_id in (${org});
    delete from app.team_assignment where organization_id in (${org});
    delete from app.waitlist_entry where organization_id in (${org});
    delete from app.waiver_signature where organization_id in (${org});
    delete from app.season_registration where organization_id in (${org});
    delete from app.fee_mark where organization_id in (${org});
    delete from app.card_payment where organization_id in (${org});
    delete from app.registration_window where organization_id in (${org});
    delete from app.season_waitlist where organization_id in (${org});
    delete from app.season_waiver where organization_id in (${org});
    delete from app.season_questions where organization_id in (${org});
    delete from app.season_fee where organization_id in (${org});
    delete from app.team where organization_id in (${org});
    delete from app.division where organization_id in (${org});
    delete from app.season where organization_id in (${org});
    delete from app.waiver_file where organization_id in (${org});
    delete from app.org_listing where organization_id in (${org});
    delete from app.org_stripe_account where organization_id in (${org});
    delete from app.org_branding where organization_id in (${org});
    delete from app.address_restriction where organization_id in (${org});
    update app.membership set source_invite_id = null where organization_id in (${org});
    delete from app.membership where organization_id in (${org});
    delete from app.admin_invite_contact where organization_id in (${org});
    delete from app.admin_invite where organization_id in (${org});
    delete from app.organization where id in (${org});
    `
    : "";
  const userDeletes = users
    ? `
    delete from app.notice where recipient_adult_id in (${users});
    delete from app.push_registration where adult_id in (${users});
    delete from app.terms_acceptance where adult_id in (${users});
    delete from app.adult_private where adult_id in (${users});
    delete from app.adult where id in (${users});
    delete from auth.users where id in (${users});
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

async function sweepOwn(h: Harness): Promise<void> {
  const ids = await idsForPrefix(h, PREFIX);
  await deleteRecorded(h, ids);
}

async function setup(h: Harness): Promise<OakridgeState> {
  await sweepOwn(h);
  const email = h.email(`${PREFIX}sarah`);
  const orgId = await h.createOrg(null, CLUB_NAME);
  const admin = await h.firstAdmin(orgId, email, { first: "Sarah", last: "Jenkins" });
  const today = await h.orgToday(admin, orgId);
  const year = today.slice(0, 4);
  const season = await h.createSeason(admin, orgId, {
    name: `Fall ${year}`,
    startDate: `${year}-08-03`,
    endDate: `${year}-11-14`,
    ageAsOf: `${year}-08-01`,
  });
  const division = await h.addDivision(admin, orgId, season.id, {
    name: "Juniors",
    rangeFrom: 3,
    rangeTo: 4,
  });
  const invites = await h.sql<{ id: string }>(
    "select id from app.admin_invite where organization_id = $1 order by created_at desc limit 1",
    [orgId],
  );
  const state: OakridgeState = {
    orgId,
    adminUserId: admin.userId,
    adminEmail: admin.email,
    seasonId: season.id,
    divisionId: division.id,
    inviteId: invites[0]?.id ?? "",
  };
  saveState(state);
  return state;
}

async function cleanup(h: Harness): Promise<void> {
  const state = loadState();
  const swept = await idsForPrefix(h, PREFIX);
  const userIds = [...new Set([...(state ? [state.adminUserId] : []), ...swept.userIds])];
  const orgIds = [...new Set([...(state ? [state.orgId] : []), ...swept.orgIds])];
  // Recorded org must still be the club this fixture created.
  if (state) {
    const named = await h.sql<{ id: string }>(
      "select id from app.organization where id = $1 and name = $2",
      [state.orgId, CLUB_NAME],
    );
    if (named.length === 0) {
      const idx = orgIds.indexOf(state.orgId);
      if (idx >= 0) orgIds.splice(idx, 1);
    }
  }
  await deleteRecorded(h, { userIds, orgIds });
}

async function keeper(h: Harness): Promise<void> {
  const existing = await h.sql<{ n: string }>(
    "select count(*)::text as n from auth.users where email like $1",
    [`${KEEP_PREFIX}%@example.test`],
  );
  if (Number(existing[0]?.n ?? 0) > 0) return;
  const email = h.email(`${KEEP_PREFIX}persona`);
  await h.adult(email, { first: "Riley", last: "Chen" });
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
      case "keeper": {
        await keeper(h);
        process.stdout.write(`${await personaCount(h)}\n`);
        break;
      }
      case "setup": {
        const state = await setup(h);
        process.stdout.write(
          `${JSON.stringify({ orgId: state.orgId, seasonId: state.seasonId })}\n`,
        );
        break;
      }
      case "cleanup": {
        await cleanup(h);
        process.stdout.write("cleaned\n");
        break;
      }
      case "email": {
        const state = loadState();
        if (!state) throw new Error("no Oakridge fixture state");
        process.stdout.write(`${state.adminEmail}\n`);
        break;
      }
      default:
        throw new Error("usage: count | keeper | setup | cleanup | email");
    }
  } finally {
    await h.close();
  }
}

await main();
