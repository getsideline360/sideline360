/**
 * 119b A7: Withdraw moved to More options (`@/app/(tabs)/kids/[childId]/more`): it asks first, sends, and refetches, as on the child
 * page before (009 US3).
 */
import { describe, expect, it } from "@jest/globals";
import More from "@/app/(tabs)/kids/[childId]/more";
import { press, textOf } from "../_support";
import { ORG_NAME, REG, registrationApi } from "../fake-api/registrations";
import { aliceMe, c1AsAlice, c2AsAlice, ID } from "../fixtures";
import { renderApp } from "../render";

const item = (over: Record<string, unknown> = {}) => ({
  id: REG.regLeo,
  seasonName: "Fall 2027",
  orgName: ORG_NAME,
  division: { name: "3rd–4th" },
  registeredBy: { name: "Priya Ortega", isMe: false },
  registeredAt: "2027-06-01T15:00:00.000Z",
  seasonStartDate: "2027-08-03",
  can: { withdraw: true },
  fee: null,
  team: null,
  ...over,
});
const api = (items = [item()]) =>
  registrationApi(
    { me: aliceMe, children: [c1AsAlice(), c2AsAlice()] as never },
    { childItems: { [ID.c1]: items, [ID.c2]: [item({ id: REG.regSofia })] } },
  );
const open = (a = api()) => renderApp(<More />, { api: a, params: { childId: ID.c1 } });
const sent = (a: ReturnType<typeof api>) =>
  a.reg.requests.filter((q) => q.path.endsWith("/withdraw")).map((q) => q.path);

describe("[119b A7] Withdraw on More options", () => {
  it("asks first; Cancel sends nothing and returns focus to Withdraw", async () => {
    const a = api();
    const r = await open(a);
    await press(r, "child-season-withdraw");
    expect(r.queryByTestId("withdraw-dialog")).not.toBeNull();
    expect(sent(a)).toEqual([]);
    await press(r, "withdraw-cancel");
    expect(sent(a)).toEqual([]);
    expect(r.focus.testID()).toBe("child-season-withdraw");
  });

  it("confirming withdraws this child's registration and refetches", async () => {
    const a = api();
    const r = await open(a);
    await press(r, "child-season-withdraw");
    await press(r, "withdraw-confirm");
    expect(sent(a)).toEqual([`POST /v1/children/${ID.c1}/registrations/${REG.regLeo}/withdraw`]);
    expect(r.queryByTestId("child-season-withdraw")).toBeNull();
  });

  it("once the season has started: no Withdraw, 'To withdraw, ask <org>.'", async () => {
    const r = await open(api([item({ can: { withdraw: false } })]));
    expect(textOf(r.byTestId("child-season-ask"))).toContain(ORG_NAME);
    expect(r.queryByTestId("child-season-withdraw")).toBeNull();
  });
});
