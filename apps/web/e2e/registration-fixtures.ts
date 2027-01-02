import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type FixtureState = {
  pid: number;
  db: string;
  clubASeasonId: string | null;
  clubBOrgId: string | null;
  clubBSeasonId: string | null;
  clubBEmail: string | null;
  clubBUserId: string | null;
  childIds: string[];
  pendingChildMarkers: string[];
  registrationIds: string[];
};

const STATE_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../.e2e/registration-fixtures",
);

export function fixtureStateDir(): string {
  return STATE_DIR;
}

export function dbFingerprint(dbUrl: string): string {
  const url = new URL(dbUrl.replace(/^postgres(ql)?:/, "http:"));
  return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
}

export function emptyState(db: string): FixtureState {
  return {
    pid: process.pid,
    db,
    clubASeasonId: null,
    clubBOrgId: null,
    clubBSeasonId: null,
    clubBEmail: null,
    clubBUserId: null,
    childIds: [],
    pendingChildMarkers: [],
    registrationIds: [],
  };
}

export function statePath(runId: string): string {
  return join(STATE_DIR, `${runId}.json`);
}

export function writeState(path: string, state: FixtureState): void {
  mkdirSync(STATE_DIR, { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(temp, path);
}

export function readState(path: string): FixtureState {
  return JSON.parse(readFileSync(path, "utf8")) as FixtureState;
}

export function listStateFiles(): string[] {
  try {
    return readdirSync(STATE_DIR)
      .filter((name) => name.endsWith(".json"))
      .map((name) => join(STATE_DIR, name));
  } catch {
    return [];
  }
}

export function processEnded(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return true;
  try {
    process.kill(pid, 0);
    return false;
  } catch {
    return true;
  }
}

export function removeStateFile(path: string): void {
  unlinkSync(path);
}
