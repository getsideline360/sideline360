/** [119d] A page opened over a child's sheet has a header button labelled "Back" that goes back. */
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import * as expoRouter from "expo-router";
import ChildMoreOptions from "@/app/(tabs)/kids/[childId]/more";
import { newApi, press } from "../_support";
import { aliceMe, c1AsBob } from "../fixtures";
import { renderApp } from "../render";

const open = () =>
  renderApp(<ChildMoreOptions />, {
    api: newApi({ me: aliceMe, children: [c1AsBob()] }),
    params: { childId: c1AsBob().id },
  });

/** The Kids stack as it stands when the page opens. */
function stackIs(...names: string[]) {
  const real = expoRouter.useNavigation;
  const navigation = real();
  jest.spyOn(expoRouter, "useNavigation").mockReturnValue({
    ...navigation,
    getState: () => ({ index: names.length - 1, routes: names.map((name) => ({ name })) }),
  } as never);
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("[119d] Back over the child's sheet", () => {
  it("shows Back, which goes back", async () => {
    stackIs("index", "[childId]/index", "[childId]/more");
    const r = await open();
    expect(r.byTestId("child-sheet-back").props.accessibilityLabel).toBe("Back");
    await press(r, "child-sheet-back");
    expect(r.router.wentBack()).toBe(true);
  });

  it("adds no button when the page was not opened over the sheet", async () => {
    stackIs("index", "[childId]/more");
    const r = await open();
    expect(r.queryByTestId("child-sheet-back")).toBeNull();
  });
});
