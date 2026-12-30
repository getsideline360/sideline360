/**
 * 119b A2/A4: Registrations & payments on Family (`@/app/(tabs)/kids/index`). Pay follows `fee.can.pay` and the amount, per child; a
 * failed registrations read never hides the children. Also where the Guardians row goes.
 */
import { describe, expect, it } from "@jest/globals";
import Family from "@/app/(tabs)/kids/index";
import { allText, press } from "../_support";
import { childReg, FEE, feesGuardianApi, unpaidFee } from "../fake-api/fees-guardian";
import { NY, signUpItem } from "../fake-api/needs-you";
import { aliceMe, c1AsAlice, c2AsAlice, ID } from "../fixtures";
import { renderApp } from "../render";

const PAY1 = `family-pay-${FEE.regLeo}`;
const PAY2 = `family-pay-${FEE.regSofia}`;
const reg2 = (over: Record<string, unknown> = {}) => childReg({ id: FEE.regSofia, ...over });
const world = (first = [childReg()], second = [reg2()], children = [c1AsAlice(), c2AsAlice()]) =>
  feesGuardianApi({ me: aliceMe, children }, { items: { [ID.c1]: first, [ID.c2]: second } });
const open = (api = world()) => renderApp(<Family />, { api });

describe("[119b A2] Pay on Family", () => {
  it.each([
    ["the first child", PAY1, ID.c1, FEE.regLeo],
    ["the second child", PAY2, ID.c2, FEE.regSofia],
  ])(
    "%s's Pay opens the pay step with that child's and registration's ids",
    async (_n, button, childId, regId) => {
      const r = await open();
      await press(r, button);
      const [path, query] = (r.router.lastHref() ?? "").split("?");
      expect(path).toBe(`/(tabs)/kids/${childId}/pay`);
      expect(new URLSearchParams(query).get("registrationId")).toBe(regId);
    },
  );

  it.each([
    ["can.pay is false", unpaidFee({ can: { pay: false } })],
    ["there is no amount", unpaidFee({ amountCents: null })],
  ])("no Pay when %s, and the other child keeps theirs", async (_n, fee) => {
    const r = await open(world([childReg()], [reg2({ fee })]));
    expect(r.queryByTestId(PAY1)).not.toBeNull();
    expect(r.queryByTestId(PAY2)).toBeNull();
  });

  it("no fee: no fee line and no Pay", async () => {
    const r = await open(world([childReg({ fee: null })], [reg2({ fee: null })]));
    expect(r.queryByTestId("family-guardians")).not.toBeNull();
    expect(r.queryByTestId(PAY1)).toBeNull();
    expect(r.queryByTestId(PAY2)).toBeNull();
    expect(allText(r)).not.toMatch(/Season fee|Unpaid/);
  });

  it("a failed registrations read leaves every child listed and the other child's Pay", async () => {
    const api = world();
    api.fail(
      "GET",
      `/v1/children/${ID.c2}/registrations`,
      { status: 500, code: "internal" },
      Number.POSITIVE_INFINITY,
    );
    const r = await open(api);
    expect(r.queryByTestId(`kid-row-${ID.c1}`)).not.toBeNull();
    expect(r.queryByTestId(`kid-row-${ID.c2}`)).not.toBeNull();
    expect(r.queryByTestId(PAY1)).not.toBeNull();
    expect(r.queryByTestId(PAY2)).toBeNull();
    expect(r.queryByTestId("banner-retry")).not.toBeNull();
  });

  it("an open sign-up opens today's sign-up page", async () => {
    const api = world();
    api.seed({ family: { events: [], needsYou: [signUpItem()] } });
    const r = await open(api);
    await press(r, `family-signup-${NY.spring}`);
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/sign-up?c=${NY.code}`);
  });
});

describe("[119b A4] the Guardians row", () => {
  it("with two children opens the Guardians page", async () => {
    const r = await open();
    await press(r, "family-guardians");
    expect(r.router.lastHref()).toBe("/(tabs)/kids/guardians");
  });

  it("with one child opens that child's guardians directly", async () => {
    const r = await open(world([childReg()], [], [c1AsAlice()]));
    await press(r, "family-guardians");
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/${ID.c1}/guardians`);
  });
});
