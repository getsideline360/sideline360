/**
 * 119b navigation (`stack-sim.ts`): where the child sheet and the pages opened from it, or from Family, leave the stack.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { userEvent, waitFor } from "@testing-library/react-native";
import ChildSheet from "@/app/(tabs)/kids/[childId]/index";
import More from "@/app/(tabs)/kids/[childId]/more";
import Pay from "@/app/(tabs)/kids/[childId]/pay";
import Family from "@/app/(tabs)/kids/index";
import { markOpenedFrom } from "@/features/notices/origin";
import { newApi, press } from "../_support";
import type { FakeApiImpl } from "../fake-api";
import { childReg, FEE, feesGuardianApi } from "../fake-api/fees-guardian";
import { harness } from "../fake-api/harness";
import { aliceMe, c1AsAlice, c1AsBob, c2AsAlice, ID } from "../fixtures";
import { createFakeDevice, renderApp, setScreenFocused } from "../render";
import { applyNav, queryParams } from "../stack-sim";

jest.mock("@/features/fees/paymentSheet", () => require("../mocks/paymentSheet"));

const KIDS = "/(tabs)/kids";
const SHEET = `${KIDS}/${ID.c1}`;
const api = () =>
  feesGuardianApi(
    { me: aliceMe, children: [c1AsAlice(), c2AsAlice()] },
    { items: { [ID.c1]: [childReg()], [ID.c2]: [] } },
  );
const openSheet = async (a = api(), params: Record<string, string> = {}) => {
  const r = await renderApp(<ChildSheet />, { api: a, params: { childId: ID.c1, ...params } });
  expect(r.queryByTestId("child-sheet")).not.toBeNull();
  return r;
};

describe.each([
  ["Family", Family, [KIDS], `family-pay-${FEE.regLeo}`],
  ["the child sheet", ChildSheet, [KIDS, SHEET], `child-season-pay-${FEE.regLeo}`],
] as const)("[119b] Pay from %s", (_name, Screen, before, button) => {
  it("returns to it", async () => {
    const a = api();
    const from = await renderApp(<Screen />, { api: a, params: { childId: ID.c1 } });
    if (Screen === ChildSheet) expect(from.queryByTestId("child-sheet")).not.toBeNull();
    await press(from, button);
    const opened = applyNav(before, from.router.calls);
    expect(opened).toHaveLength(before.length + 1);
    const step = await renderApp(<Pay />, {
      api: a,
      params: { childId: ID.c1, ...queryParams(opened.at(-1) as string) },
    });
    await press(step, "pay-step-later");
    expect(applyNav(opened, step.router.calls)).toEqual([...before]);
  });
});

describe("[119b] Leave as guardian", () => {
  it("from the sheet through More options ends on Family with no sheet", async () => {
    const a = newApi({ me: aliceMe, children: [c1AsBob()] });
    const sheet = await openSheet(a as never);
    await press(sheet, "child-more");
    const opened = applyNav([KIDS, SHEET], sheet.router.calls);
    const more = await renderApp(<More />, { api: a, params: { childId: ID.c1 } });
    await press(more, "child-leave");
    await press(more, "leave-confirm");
    expect(applyNav(opened, more.router.calls)).toEqual([KIDS]);
  });
});

describe("[119b] Account and Activity from Family open once in the Home tab", () => {
  const HOME = "/(tabs)/home";
  const home = { crossTab: true };
  const family = () => renderApp(<Family />, { api: api() });

  it.each(["family-notifications", "family-avatar"])(
    "%s twice leaves one Account page",
    async (control) => {
      const r = await family();
      await press(r, control);
      const once = applyNav([HOME], r.router.calls, home);
      expect(once).toEqual([HOME, `${HOME}/account`]);
      const seen = r.router.calls.length;
      await press(r, control);
      expect(applyNav(once, r.router.calls.slice(seen), home)).toEqual(once);
    },
  );

  it("with Home left on Activity, the avatar leaves [home, account]", async () => {
    const r = await family();
    await press(r, "family-avatar");
    expect(applyNav([HOME, `${HOME}/activity`], r.router.calls, home)).toEqual([
      HOME,
      `${HOME}/account`,
    ]);
  });
});

describe("[119b] switching child", () => {
  it("adds no screen: the same sheet, then close is Family", async () => {
    const r = await openSheet();
    await press(r, `child-switch-${ID.c2}`);
    expect(harness.setParams).toEqual([{ childId: ID.c2, registered: "" }]);
    expect(applyNav([KIDS, SHEET], r.router.calls)).toEqual([KIDS, SHEET]);
  });
});

describe("[119b] closing the sheet goes back to where it came from", () => {
  it.each(["child-done", "child-sheet-header-close", "child-sheet-dim"])(
    "%s goes back one screen, once",
    async (control) => {
      const r = await openSheet();
      await userEvent.press(r.byTestId(control));
      await waitFor(() => expect(r.router.wentBack()).toBe(true));
      expect(r.router.calls.map((c) => c.method)).toEqual(["back"]);
      expect(applyNav([KIDS, SHEET], r.router.calls)).toEqual([KIDS]);
    },
  );

  it("after Register: Family, which was put under it", async () => {
    const href = `${SHEET}?registered=${FEE.regLeo}`;
    const r = await openSheet(api(), { registered: FEE.regLeo });
    await userEvent.press(r.byTestId("child-done"));
    await waitFor(() => expect(r.router.wentBack()).toBe(true));
    expect(applyNav([KIDS, href], r.router.calls)).toEqual([KIDS]);
  });

  it.each([
    ["activity", "/(tabs)/home/activity"],
    ["home", "/(tabs)/home"],
  ] as const)("opened from a notice or Home (%s): back to it", async (origin, href) => {
    markOpenedFrom(ID.c1, origin);
    const r = await openSheet();
    await userEvent.press(r.byTestId("child-done"));
    await waitFor(() => expect(r.router.wentBack()).toBe(true));
    // `router.back()` in the app runs through the page's own guard; the mock only records it, so run it.
    await r.nav.requestBack();
    expect(r.nav.left).toBe(true);
    expect(r.router.hrefs()).toContain(href);
  });
});

describe("[119b] Family behind another tab", () => {
  it("reads no child when the app returns to the foreground", async () => {
    const a = api();
    const impl = a as unknown as FakeApiImpl;
    const inner = impl.handle.bind(impl);
    const reads: string[] = [];
    impl.handle = async (input, init) => {
      const path = new URL(String(input), "http://fake.test").pathname;
      if (path.startsWith("/v1/children/")) reads.push(path);
      return inner(input, init);
    };
    const device = createFakeDevice();
    const r = await renderApp(<Family />, { api: a, device });
    expect(reads.length).toBeGreaterThan(0);
    await setScreenFocused(false);
    reads.length = 0;
    device.appState.emit("background");
    device.appState.emit("active");
    await r.settle();
    expect(reads).toEqual([]);
  });
});
