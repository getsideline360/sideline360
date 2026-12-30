/**
 * 119b navigation (`stack-sim.ts`): Remove and Make managing opened from a child's guardians page come back to it.
 */
import { describe, expect, it } from "@jest/globals";
import Guardians from "@/app/(tabs)/kids/[childId]/guardians";
import HandOff from "@/app/(tabs)/kids/[childId]/hand-off";
import Remove from "@/app/(tabs)/kids/[childId]/remove";
import { newApi, press } from "../_support";
import { aliceMe, c1AsAlice, ID } from "../fixtures";
import { renderApp } from "../render";
import { applyNav, queryParams } from "../stack-sim";

const KIDS = "/(tabs)/kids";
const PAGE = `${KIDS}/${ID.c1}/guardians`;

describe.each([
  ["Remove", `guardian-remove-${ID.gBobC1}`, Remove, "remove-confirm"],
  ["Make managing", `guardian-handoff-${ID.gBobC1}`, HandOff, "handoff-confirm"],
] as const)("[119b] %s", (_name, button, Screen, confirm) => {
  it("[kids, guardians, sheet] + confirm -> [kids, guardians]", async () => {
    const api = newApi({ me: aliceMe, children: [c1AsAlice()] });
    const page = await renderApp(<Guardians />, { api, params: { childId: ID.c1 } });
    await press(page, button);
    const opened = applyNav([KIDS, PAGE], page.router.calls);
    expect(opened).toHaveLength(3);
    const params = { childId: ID.c1, ...queryParams(opened[2] as string) };
    const sheet = await renderApp(<Screen />, {
      api,
      params: { guardianshipId: ID.gBobC1, ...params },
    });
    await press(sheet, confirm);
    expect(applyNav(opened, sheet.router.calls)).toEqual([KIDS, PAGE]);
  });
});
