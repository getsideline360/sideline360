import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, NetworkError } from "@sm/api-client";
import type { SeasonScheduleRow } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  arriveChip,
  cancelledChip,
  changedChip,
  countsLine,
  failureMessage,
  filterByKind,
  groupByDate,
  kindCounts,
  mapScheduleFailure,
  previewSentence,
  rowDetail,
  rowTitle,
  teamsForDivision,
} from "../src/features/schedules/view";

const team = { id: "11111111-1111-4111-8111-111111111111", name: "Oakridge Navy" };
const division = { id: "22222222-2222-4222-8222-222222222222", name: "3rd–4th" };

function row(
  partial: Partial<SeasonScheduleRow> & Pick<SeasonScheduleRow, "id" | "kind" | "date">,
): SeasonScheduleRow {
  return {
    version: 1,
    startTime: "18:00",
    endTime: "19:30",
    arriveTime: "17:30",
    location: "Oakridge Field 2",
    opponent: partial.kind === "game" ? "Westlake" : null,
    homeAway: partial.kind === "game" ? "home" : null,
    notes: null,
    cancelled: null,
    changed: null,
    ended: false,
    team,
    division,
    ...partial,
  };
}

describe("schedule view mapping", () => {
  it("names a practice and a game from team and opponent", () => {
    expect(rowTitle(row({ id: "a", kind: "practice", date: "2027-09-03" }))).toBe(
      "Oakridge Navy · Practice",
    );
    expect(rowTitle(row({ id: "b", kind: "game", date: "2027-09-05" }))).toBe(
      "Oakridge Navy vs. Westlake",
    );
    expect(
      rowTitle(
        row({
          id: "c",
          kind: "game",
          date: "2027-09-05",
          homeAway: "away",
          opponent: "Eastview",
          team: { ...team, name: "JV White" },
        }),
      ),
    ).toBe("JV White at Eastview");
  });

  it("puts location and kickoff on the detail line", () => {
    expect(
      rowDetail(row({ id: "b", kind: "game", date: "2027-09-05", startTime: "10:00" })),
    ).toMatch(/Oakridge Field 2/);
    expect(
      rowDetail(row({ id: "b", kind: "game", date: "2027-09-05", startTime: "10:00" })),
    ).toMatch(/Kickoff/);
    expect(arriveChip("17:30")).toMatch(/Arrival Time Set/);
    expect(arriveChip(null)).toBeNull();
  });

  it("shows cancelled and changed chips from the API fields", () => {
    expect(
      cancelledChip(
        row({
          id: "c",
          kind: "practice",
          date: "2027-09-03",
          cancelled: { reason: "weather", reasonText: null },
        }),
      ),
    ).toMatch(/Cancelled/);
    expect(
      changedChip(
        row({
          id: "d",
          kind: "practice",
          date: "2027-09-03",
          changed: { was: { startTime: "18:00" } },
        }),
      ),
    ).toMatch(/start time/);
  });

  it("groups rows by date and marks dates before the season start", () => {
    const groups = groupByDate(
      [
        row({ id: "1", kind: "practice", date: "2027-07-25" }),
        row({ id: "2", kind: "practice", date: "2027-09-03" }),
        row({ id: "3", kind: "game", date: "2027-09-03" }),
      ],
      "2027-08-03",
    );
    expect(groups).toHaveLength(2);
    expect(groups[0]?.preSeason).toBe(true);
    expect(groups[1]?.items).toHaveLength(2);
  });
});

describe("schedule filters", () => {
  const items = [
    row({ id: "1", kind: "practice", date: "2027-09-03" }),
    row({ id: "2", kind: "game", date: "2027-09-05" }),
  ];

  it("filters the loaded page by kind", () => {
    expect(filterByKind(items, "all")).toHaveLength(2);
    expect(filterByKind(items, "game").map((item) => item.id)).toEqual(["2"]);
    expect(kindCounts(items)).toEqual({ all: 2, games: 1, practices: 1 });
  });

  it("narrows teams to the chosen division", () => {
    const teams = teamsForDivision(
      {
        divisions: [
          { id: division.id, name: division.name, teams: [{ ...team, archived: false }] },
          {
            id: "33333333-3333-4333-8333-333333333333",
            name: "5th",
            teams: [
              {
                id: "44444444-4444-4444-8444-444444444444",
                name: "Oakridge Blue",
                archived: false,
              },
            ],
          },
        ],
      },
      division.id,
    );
    expect(teams.map((item) => item.name)).toEqual(["Oakridge Navy"]);
  });

  it("writes the season counts from the API", () => {
    expect(countsLine({ counts: { toCome: 4, cancelledToCome: 1, past: 2 } })).toBe(
      "4 to come · 1 cancelled · 2 past",
    );
  });
});

describe("schedule error mapping", () => {
  it("maps conflict, missing access, and network failures", () => {
    expect(mapScheduleFailure(new ApiError(409, "edit_conflict"))).toBe("conflict");
    expect(mapScheduleFailure(new ApiError(404, "not_found"))).toBe("denied");
    expect(mapScheduleFailure(new ApiError(403, "not_admin"))).toBe("denied");
    expect(mapScheduleFailure(new NetworkError())).toBe("error");
    expect(failureMessage("conflict", new ApiError(409, "edit_conflict"))).toMatch(/changed/);
    expect(failureMessage("error", new NetworkError())).toMatch(/connection/);
  });

  it("turns a preview issue into a sentence", () => {
    expect(previewSentence("too_many", 121, null, null)).toMatch(/too many/);
    expect(previewSentence(null, 2, "2027-09-07", "2027-09-14")).toMatch(/2 practices/);
  });
});

describe("schedule API client", () => {
  it("does not call the API with a raw fetch", () => {
    const dir = join(import.meta.dirname, "../src/features/schedules");
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
      const source = readFileSync(join(dir, file), "utf8");
      expect(source).not.toMatch(/fetch\([^)]*\/v1\//);
    }
  });
});
