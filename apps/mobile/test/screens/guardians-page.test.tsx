/**
 * 119b A5: "<child>'s guardians" (`@/app/(tabs)/kids/[childId]/guardians`, params `{ childId }`). Who sees which control is what the
 * child page showed before (001 FR-014, FR-023): it follows `can.*` and the role, and never crosses to another child.
 */
import { describe, expect, it } from "@jest/globals";
import Guardians from "@/app/(tabs)/kids/[childId]/guardians";
import { allText, newApi, press } from "../_support";
import { aliceMe, c1AsAlice, c1AsBob, c1AtLimit, c2AsAlice, ID, openInvite } from "../fixtures";
import { renderApp } from "../render";

const CARLA = "95555555-0000-4000-8000-0000000000c2";
const maya = () => {
  const base = c2AsAlice();
  return c2AsAlice({
    guardians: [
      ...base.guardians,
      {
        guardianshipId: CARLA,
        adultId: "a5555555-0000-4000-8000-0000000000c2",
        firstName: "Carla",
        lastName: "Nguyen",
        relationship: "grandparent",
        role: "guardian",
        isMe: false,
      },
    ],
    openInvites: [openInvite({ inviteId: ID.invite2, inviteeName: "Dana Ortiz" })],
  });
};
const invited = () => [openInvite({ inviteeName: "Carlos Mendez" })];
const open = (
  children = [c1AsAlice({ openInvites: invited() }), maya()],
  childId: string = ID.c1,
) => renderApp(<Guardians />, { api: newApi({ me: aliceMe, children }), params: { childId } });

describe("[119b A5] the managing guardian", () => {
  it("lists this child's guardians and waiting invite; Remove and Make managing on others, none on their own row", async () => {
    const r = await open();
    for (const id of [
      `guardian-row-${ID.gAliceC1}`,
      `guardian-row-${ID.gBobC1}`,
      `invite-row-${ID.invite1}`,
      `guardian-remove-${ID.gBobC1}`,
      `guardian-handoff-${ID.gBobC1}`,
      "child-invite",
    ])
      expect([id, r.queryByTestId(id) !== null]).toEqual([id, true]);
    expect(r.queryByTestId(`guardian-remove-${ID.gAliceC1}`)).toBeNull();
    expect(r.queryByTestId(`guardian-handoff-${ID.gAliceC1}`)).toBeNull();
    expect(r.queryByTestId("child-invite-limit")).toBeNull();
  });

  it("shows nothing of another child's guardians or invites, either way round", async () => {
    const sam = await open();
    expect(sam.queryByTestId(`guardian-row-${CARLA}`)).toBeNull();
    expect(sam.queryByTestId(`invite-row-${ID.invite2}`)).toBeNull();
    expect(allText(sam)).not.toMatch(/Carla|Dana Ortiz/);
    const other = await open(undefined, ID.c2);
    expect(other.queryByTestId(`guardian-row-${CARLA}`)).not.toBeNull();
    expect(other.queryByTestId(`guardian-remove-${CARLA}`)).not.toBeNull();
    expect(other.queryByTestId(`guardian-row-${ID.gBobC1}`)).toBeNull();
    expect(other.queryByTestId(`guardian-remove-${ID.gBobC1}`)).toBeNull();
    expect(allText(other)).not.toMatch(/Bob|Carlos/);
  });

  it.each([
    ["child-invite", `/(tabs)/kids/${ID.c1}/invite`],
    [`guardian-remove-${ID.gBobC1}`, `/(tabs)/kids/${ID.c1}/remove`],
    [`guardian-handoff-${ID.gBobC1}`, `/(tabs)/kids/${ID.c1}/hand-off`],
    [`invite-row-${ID.invite1}`, `/(tabs)/kids/${ID.c1}/invite`],
  ])("%s opens today's page for this child", async (testID, path) => {
    const r = await open();
    await press(r, testID);
    expect(r.router.lastHref()?.split("?")[0]).toBe(path);
  });

  it("controls follow `can.*`, not the role label", async () => {
    const r = await open([
      c1AsAlice({ can: { invite: false, removeGuardians: false, handOff: false, leave: false } }),
    ]);
    expect(r.queryByTestId(`guardian-row-${ID.gBobC1}`)).not.toBeNull();
    expect(r.queryByTestId(`guardian-remove-${ID.gBobC1}`)).toBeNull();
    expect(r.queryByTestId(`guardian-handoff-${ID.gBobC1}`)).toBeNull();
  });

  it("at the limit Invite is disabled, says why, and opens nothing", async () => {
    const r = await open([c1AtLimit()]);
    const button = r.byTestId("child-invite");
    expect(button.props.accessibilityState?.disabled ?? button.props["aria-disabled"]).toBe(true);
    expect(r.queryByTestId("child-invite-limit")).not.toBeNull();
    await press(r, "child-invite");
    expect(r.router.hrefs()).toEqual([]);
  });
});

describe("[119b A5] a non-managing guardian", () => {
  it("sees the guardians but no Remove, Make managing or Invite", async () => {
    const r = await open([c1AsBob()]);
    expect(r.queryByTestId(`guardian-row-${ID.gAliceC1}`)).not.toBeNull();
    expect(r.queryByTestId(`guardian-row-${ID.gBobC1}`)).not.toBeNull();
    for (const id of [
      "child-invite",
      `guardian-remove-${ID.gAliceC1}`,
      `guardian-remove-${ID.gBobC1}`,
      `guardian-handoff-${ID.gAliceC1}`,
      `guardian-handoff-${ID.gBobC1}`,
    ])
      expect([id, r.queryByTestId(id)]).toEqual([id, null]);
  });

  it("a waiting invite does not open", async () => {
    const r = await open([c1AsBob({ openInvites: invited() })]);
    await press(r, `invite-row-${ID.invite1}`);
    expect(r.router.hrefs()).toEqual([]);
  });
});
