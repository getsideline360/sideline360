/**
 * 119b A6: the child sheet (`@/app/(tabs)/kids/[childId]/index`). It says only whether a health note exists, never its text; Done is
 * the primary (blue) button only when no Pay button shows.
 */
import { describe, expect, it } from "@jest/globals";
import { homeTheme } from "@sm/theme";
import ChildSheet from "@/app/(tabs)/kids/[childId]/index";
import type { FakeApi } from "../_helpers";
import { allText, press, styleOf } from "../_support";
import { childReg, FEE, feesGuardianApi, paidByCard, unpaidFee } from "../fake-api/fees-guardian";
import { childDetails, registrationApi, storedItem } from "../fake-api/registrations";
import { aliceMe, c1AsAlice, c2AsAlice, ID } from "../fixtures";
import { renderApp } from "../render";

const NOTE = "Peanut allergy, carries an EpiPen";
const withHealth = (health: unknown) => {
  const api = registrationApi(
    { me: aliceMe, children: [c1AsAlice(), c2AsAlice()] as never },
    { childItems: { [ID.c1]: [] } },
  );
  api.reg.details[ID.c1] = childDetails({ items: { health } });
  return api;
};
const open = (api: FakeApi) => renderApp(<ChildSheet />, { api, params: { childId: ID.c1 } });

describe("[119b A6] the health note", () => {
  it("a stored note reads 'On file' and its text is nowhere on the sheet, spoken labels included", async () => {
    const r = await open(withHealth(storedItem({ nothing: false, note: NOTE })));
    expect(r.queryByTestId("child-sheet")).not.toBeNull();
    expect(allText(r)).toContain("On file");
    expect(JSON.stringify(r.view.toJSON())).not.toMatch(/Peanut|EpiPen/);
  });

  it("nothing stored reads 'None given'", async () => {
    const r = await open(withHealth(null));
    expect(allText(r)).toContain("None given");
    expect(allText(r)).not.toContain("On file");
  });
});

describe("[119b A6] Done", () => {
  const sheet = (fee: unknown) =>
    open(
      feesGuardianApi(
        { me: aliceMe, children: [c1AsAlice()] },
        { items: { [ID.c1]: [childReg({ fee })] } },
      ),
    );

  it("is not primary while a Pay button shows", async () => {
    const r = await sheet(unpaidFee());
    expect(r.queryByTestId(`child-season-pay-${FEE.regLeo}`)).not.toBeNull();
    expect(styleOf(r.byTestId("child-done")).backgroundColor).not.toBe(homeTheme.color.accent);
  });

  it.each([
    ["the fee is paid", paidByCard()],
    ["the guardian may not pay by card", unpaidFee({ can: { pay: false } })],
    ["there is no fee", null],
  ])("is primary when %s", async (_n, fee) => {
    const r = await sheet(fee);
    expect(r.queryByTestId(`child-season-pay-${FEE.regLeo}`)).toBeNull();
    expect(styleOf(r.byTestId("child-done")).backgroundColor).toBe(homeTheme.color.accent);
  });

  it("Guardians opens this child's guardians page", async () => {
    const r = await sheet(null);
    await press(r, "child-guardians");
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/${ID.c1}/guardians`);
  });
});
