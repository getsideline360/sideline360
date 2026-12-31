/**
 * [156 A3, A5-A8] "Who's coming" on the coach's and admin's event page: the three numbers, the sheet of names and the
 * part's loading, failed, stale, numbers-only and absent states. Ids: `e2e/flows/TESTIDS.md` "156 Who's coming".
 * Data: `fake-api/schedules.ts` (`teamAnswers`; an event with no seeded answers is a 404).
 */
import { describe, expect, it } from "@jest/globals";
import AdminEvent from "@/app/(tabs)/admin/[orgId]/seasons/[seasonId]/divisions/[divisionId]/teams/[teamId]/events/[eventId]/index";
import KidsEvent from "@/app/(tabs)/kids/[childId]/teams/[teamId]/events/[eventId]";
import CoachEvent from "@/app/(tabs)/teams/[teamId]/events/[eventId]/index";
import { newApi, press, textOf } from "../_support";
import { expectAccessible } from "../a11y";
import { rosterApi } from "../fake-api/rosters";
import {
  EV,
  ID,
  type SchedulesApi,
  type SeedAnswers,
  schedulesOn,
  teamAnswers,
} from "../fake-api/schedules";
import { aliceMe, c1AsAlice } from "../fixtures";
import { renderApp } from "../render";
import { adminParams, holdGets, testIdsIn } from "../schedules-support";

const full = () =>
  teamAnswers({
    going: ["Noah Adeyemi", "Ethan Brooks"],
    notGoing: ["Caleb Dawson"],
    noAnswer: ["Christopher Schwarzenbach"],
  });
const coachApi = (answers: SeedAnswers | undefined, n = 3) => {
  const api = schedulesOn(rosterApi(), { coach: true });
  if (answers !== undefined) api.sch.answers[EV(n)] = answers;
  return api;
};
const openCoach = (api: SchedulesApi, n = 3, fontScale = 1) =>
  renderApp(<CoachEvent />, { api, params: { teamId: ID.navy, eventId: EV(n) }, fontScale });
type R = Awaited<ReturnType<typeof openCoach>>;
const groups = (r: R) =>
  testIdsIn(r.byTestId("whos-coming-sheet"))
    .filter((id) => id.startsWith("whos-coming-group-"))
    .map((id) => id.replace("whos-coming-group-", ""));
/** Makes every answers read fail as a phone with no signal does, until called with false. */
function signal(api: SchedulesApi) {
  let off = false;
  const impl = api as unknown as { handle: (i: unknown, o?: unknown) => Promise<unknown> };
  const handle = impl.handle.bind(impl);
  impl.handle = async (input, opts) => {
    if (off && String(input).endsWith("/answers")) throw new TypeError("Network request failed");
    return handle(input, opts);
  };
  return (on: boolean) => {
    off = !on;
  };
}

describe("[156 A3] the numbers and the sheet", () => {
  it("the coach's page shows the three numbers as buttons; 'See names' lists Not going, No answer, then Going", async () => {
    const r = await openCoach(coachApi(full()));
    expect(r.byTestId("whos-coming-going").props.accessibilityRole).toBe("button");
    expect(r.byTestId("whos-coming-going").props.accessibilityLabel).toBe("2 going");
    expect(textOf(r.byTestId("whos-coming-roster"))).toContain("4");
    await press(r, "whos-coming-see-names");
    expect(r.focus.testID()).toBe("whos-coming-sheet-title");
    expect(groups(r)).toEqual(["not-going", "no-answer", "going"]);
    expect(r.view.queryAllByTestId("whos-coming-name-going").map(textOf)).toEqual([
      "Noah Adeyemi",
      "Ethan Brooks",
    ]);
  });

  it("a tapped number's group goes on top, and closing returns focus to it", async () => {
    const r = await openCoach(coachApi(full()));
    await press(r, "whos-coming-no-answer");
    expect(groups(r)).toEqual(["no-answer", "not-going", "going"]);
    await press(r, "whos-coming-sheet-header-close");
    expect(r.queryByTestId("whos-coming-sheet")).toBeNull();
    expect(r.focus.testID()).toBe("whos-coming-no-answer");
    await press(r, "whos-coming-see-names");
    await press(r, "whos-coming-sheet-header-close");
    expect(r.focus.testID()).toBe("whos-coming-see-names");
  });

  it("a zero is not a button and its group is left out of the sheet", async () => {
    const r = await openCoach(coachApi(teamAnswers({ noAnswer: ["Noah Adeyemi"] })));
    expect(r.byTestId("whos-coming-going").props.accessibilityRole).toBeUndefined();
    expect(r.byTestId("whos-coming-going").props.onPress).toBeUndefined();
    expect(r.byTestId("whos-coming-no-answer").props.accessibilityRole).toBe("button");
    await press(r, "whos-coming-see-names");
    expect(groups(r)).toEqual(["no-answer"]);
  });

  it("the admin's page has the same part, read on the admin team path", async () => {
    const api = schedulesOn(rosterApi(), { admin: true });
    api.sch.answers[EV(3)] = full();
    const r = await renderApp(<AdminEvent />, { api, params: adminParams({ eventId: EV(3) }) });
    expect(r.queryByTestId("whos-coming-see-names")).not.toBeNull();
    expect(api.sch.reads.some((p) => p.includes("/admin/") && p.endsWith("/answers"))).toBe(true);
  });

  it("a guardian's page neither shows it nor asks for it", async () => {
    const api = schedulesOn(newApi({ me: aliceMe, children: [c1AsAlice()] as never }), {
      guardian: {
        childId: ID.child,
        firstName: "Leo",
        items: [
          {
            registrationId: ID.reg,
            team: { id: ID.navy, name: "3rd–4th Navy" },
            next: null,
            nextOpen: null,
            hasPast: true,
          },
        ],
      },
    });
    api.sch.answers[EV(3)] = full();
    const r = await renderApp(<KidsEvent />, {
      api,
      params: { childId: ID.child, teamId: ID.navy, eventId: EV(3) },
    });
    expect(r.queryByTestId("event-title")).not.toBeNull();
    expect(r.queryByTestId("whos-coming")).toBeNull();
    expect(api.sch.reads.some((p) => p.endsWith("/answers"))).toBe(false);
  });
});

describe("[156 A5] numbers without names", () => {
  it("nothing is tappable and there is no 'See names'", async () => {
    const r = await openCoach(
      coachApi(teamAnswers({ going: ["A B"], noAnswer: ["C D"] }, { names: false })),
    );
    expect(r.queryByTestId("whos-coming-see-names")).toBeNull();
    for (const id of ["whos-coming-going", "whos-coming-no-answer"]) {
      expect(r.byTestId(id).props.accessibilityRole).toBeUndefined();
      expect(r.byTestId(id).props.onPress).toBeUndefined();
    }
  });
});

describe("[156 A6] cancelled and ended events", () => {
  it.each([
    ["cancelled", 2],
    ["ended", 91],
  ])("a %s event has no part and asks for nothing", async (_name, n) => {
    const api = coachApi(full(), n);
    const r = await openCoach(api, n);
    expect(r.queryByTestId("event-title")).not.toBeNull();
    expect(r.queryByTestId("whos-coming")).toBeNull();
    expect(api.sch.reads.some((p) => p.endsWith("/answers"))).toBe(false);
  });

  it("`answers: null` from the server shows no part", async () => {
    const r = await openCoach(coachApi(null));
    expect(r.queryByTestId("event-title")).not.toBeNull();
    expect(r.queryByTestId("whos-coming")).toBeNull();
  });
});

describe("[156 A7] loading and failing", () => {
  it("the time and place show while the numbers load", async () => {
    const api = coachApi(full());
    const held = holdGets(api, /\/answers$/);
    const r = await openCoach(api);
    expect(r.queryByTestId("event-when")).not.toBeNull();
    expect(r.queryByTestId("whos-coming-loading")).not.toBeNull();
    held.release();
    await r.settle();
    expect(r.queryByTestId("whos-coming-loading")).toBeNull();
    expect(r.queryByTestId("whos-coming-going")).not.toBeNull();
  });

  it("only this part fails, and 'Try again' loads it", async () => {
    const api = coachApi(full());
    api.sch.fail("GET", /\/answers$/, { status: 500, code: "internal" }, 2);
    const r = await openCoach(api);
    expect(r.queryByTestId("event-when")).not.toBeNull();
    expect(r.queryByTestId("whos-coming-error")).not.toBeNull();
    await press(r, "whos-coming-retry");
    expect(r.queryByTestId("whos-coming-error")).toBeNull();
    expect(r.queryByTestId("whos-coming-going")).not.toBeNull();
  });

  it("a failed refresh keeps the last numbers with their time, in the sheet too", async () => {
    const api = coachApi(full());
    const set = signal(api);
    const r = await openCoach(api);
    expect(r.queryByTestId("whos-coming-stale")).toBeNull();
    set(false);
    await r.nav.refocus();
    await r.settle();
    expect(textOf(r.byTestId("whos-coming-stale"))).toMatch(/\d{1,2}:\d{2} [AP]M/);
    expect(r.byTestId("whos-coming-going").props.accessibilityLabel).toBe("2 going");
    await press(r, "whos-coming-see-names");
    expect(r.queryByTestId("whos-coming-sheet-stale")).not.toBeNull();
  });

  it("coming back into view reads the numbers again", async () => {
    const api = coachApi(full());
    const r = await openCoach(api);
    api.sch.answers[EV(3)] = teamAnswers({ going: ["A B", "C D", "E F"] });
    await r.nav.refocus();
    await r.settle();
    expect(r.byTestId("whos-coming-going").props.accessibilityLabel).toBe("3 going");
  });

  it("a 404 on a later read takes the loaded names off the page", async () => {
    const api = coachApi(full());
    const r = await openCoach(api);
    delete api.sch.answers[EV(3)];
    await r.nav.refocus();
    await r.settle();
    expect(r.queryByTestId("whos-coming")).toBeNull();
  });
});

describe("[156 A8] large text", () => {
  it("at 2x the page and the sheet stay accessible", async () => {
    const r = await openCoach(coachApi(full()), 3, 2);
    await expectAccessible(r);
    await press(r, "whos-coming-see-names");
    await expectAccessible(r);
    expect(r.view.queryAllByTestId("whos-coming-name-going")).toHaveLength(2);
  });
});
