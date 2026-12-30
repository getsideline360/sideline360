/**
 * 119b review: the child sheet reads the details rarely (they share a limit with saving), and a failed registrations read does not
 * hide the next event.
 */
import { describe, expect, it } from "@jest/globals";
import { act, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import ChildDetails from "@/app/(tabs)/kids/[childId]/details";
import ChildSheet from "@/app/(tabs)/kids/[childId]/index";
import type { FakeApi, RenderedApp } from "../_helpers";
import { allText, press } from "../_support";
import type { FakeApiImpl } from "../fake-api";
import { changeParams } from "../fake-api/mocks/expo-router";
import { childDetails, registrationApi } from "../fake-api/registrations";
import { game, ID as SCH, schedulesOn } from "../fake-api/schedules";
import { aliceMe, c1AsAlice, c2AsAlice, ID } from "../fixtures";
import { renderApp } from "../render";

const world = () => {
  const api = registrationApi(
    { me: aliceMe, children: [c1AsAlice(), c2AsAlice()] as never },
    { childItems: { [ID.c1]: [], [ID.c2]: [] } },
  );
  api.reg.details[ID.c1] = childDetails();
  api.reg.details[ID.c2] = childDetails();
  return api;
};

/** Records the details reads (not saves) of every child. */
function detailsReads(api: FakeApi): string[] {
  const impl = api as unknown as FakeApiImpl;
  const inner = impl.handle.bind(impl);
  const reads: string[] = [];
  impl.handle = async (input, init) => {
    const path = new URL(String(input), "http://fake.test").pathname;
    if (path.endsWith("/details") && (init?.method ?? "GET") === "GET") reads.push(path);
    return inner(input, init);
  };
  return reads;
}

type Shown = "sheet" | "details" | "nothing";

/** The sheet, All details or neither, so a test can leave the sheet and come back with the same cache. */
function Host() {
  const [shown, setShown] = useState<Shown>("sheet");
  return (
    <View>
      {(["sheet", "details", "nothing"] as const).map((v) => (
        <Pressable key={v} testID={`show-${v}`} onPress={() => setShown(v)} />
      ))}
      {shown === "sheet" ? <ChildSheet /> : shown === "details" ? <ChildDetails /> : null}
    </View>
  );
}

/** The sheet is modal to a screen reader, so the host's buttons count as hidden while it is up. */
async function show(r: RenderedApp, shown: Shown) {
  await userEvent.press(r.view.getByTestId(`show-${shown}`, { includeHiddenElements: true }));
  await r.settle();
}

describe("[119b] the sheet's details read", () => {
  it("reopening the sheet and switching back make no second request", async () => {
    const api = world();
    const reads = detailsReads(api);
    const r = await renderApp(<Host />, { api, params: { childId: ID.c1 } });
    expect(reads).toHaveLength(1);
    await show(r, "nothing");
    expect(r.queryByTestId("child-sheet")).toBeNull();
    await show(r, "sheet");
    for (const childId of [ID.c2, ID.c1]) {
      await act(async () => changeParams({ childId }));
      await r.settle();
    }
    expect(r.queryByTestId("child-health")).not.toBeNull();
    expect(reads.map((p) => p.includes(ID.c1))).toEqual([true, false]);
  });

  it("after a save on All details the sheet shows 'On file' without reading again", async () => {
    const api = world();
    const reads = detailsReads(api);
    const r = await renderApp(<Host />, { api, params: { childId: ID.c1 } });
    expect(allText(r)).toContain("None given");
    await show(r, "details");
    await press(r, "details-health-change");
    await userEvent.type(r.byTestId("details-health-note"), "Peanuts");
    await press(r, "details-save");
    const before = reads.length;
    await show(r, "sheet");
    expect(allText(r)).toContain("On file");
    expect(reads).toHaveLength(before);
  });
});

describe("[119b A9] the registrations read fails", () => {
  it("shows the error with Try again and still shows the next event", async () => {
    const api = schedulesOn(world(), {
      guardian: {
        childId: ID.c1,
        firstName: "Sam",
        items: [
          {
            registrationId: "d1000000-0000-4000-8000-0000000000a1",
            team: { id: SCH.navy, name: "3rd–4th Navy" },
            next: game(1),
            nextOpen: null,
            hasPast: false,
          },
        ],
      },
    });
    api.fail("GET", /\/registrations$/, { status: 500, code: "internal" }, Infinity);
    const r = await renderApp(<ChildSheet />, { api, params: { childId: ID.c1 } });
    expect(r.view.queryAllByTestId("banner-retry").length).toBeGreaterThan(0);
    expect(r.queryByTestId("child-next-card")).not.toBeNull();
  });
});
