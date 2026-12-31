/**
 * 119b A4: the Guardians page (`@/app/(tabs)/kids/guardians`, no params): one card per child (`guardians-child-<id>`) with only that
 * child's guardians and waiting invites; a child whose read fails shows Try again and no names.
 */
import { describe, expect, it } from "@jest/globals";
import GuardiansOverview from "@/app/(tabs)/kids/guardians";
import { allText, newApi, press, textOf } from "../_support";
import { aliceMe, c1AsAlice, c2AsAlice, ID, openInvite } from "../fixtures";
import { renderApp } from "../render";

const maya = () =>
  c2AsAlice({
    guardians: [
      ...c2AsAlice().guardians,
      {
        guardianshipId: "95555555-0000-4000-8000-0000000000c2",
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
const api = () =>
  newApi({
    me: aliceMe,
    children: [c1AsAlice({ openInvites: [openInvite({ inviteeName: "Carlos Mendez" })] }), maya()],
  });

describe("[119b A4] one card per child", () => {
  it("each card shows its own guardians and invites and none of the other child's", async () => {
    const r = await renderApp(<GuardiansOverview />, { api: api() });
    const sam = textOf(r.byTestId(`guardians-child-${ID.c1}`));
    const other = textOf(r.byTestId(`guardians-child-${ID.c2}`));
    expect(sam).toContain("Bob Rivera");
    expect(sam).toContain("Carlos Mendez");
    expect(sam).not.toMatch(/Carla|Dana Ortiz/);
    expect(other).toContain("Carla Nguyen");
    expect(other).toContain("Dana Ortiz");
    expect(other).not.toMatch(/Bob|Carlos/);
  });

  it.each([ID.c1, ID.c2])("the card of %s opens that child's guardians page", async (id) => {
    const r = await renderApp(<GuardiansOverview />, { api: api() });
    await press(r, `guardians-child-${id}`);
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/${id}/guardians`);
  });

  it("a child whose read fails shows Try again and no names; the other child stays; Try again loads it", async () => {
    const a = api();
    // the first read and its one retry
    a.fail("GET", `/v1/children/${ID.c2}`, { status: 500, code: "internal" }, 2);
    const r = await renderApp(<GuardiansOverview />, { api: a });
    expect(textOf(r.byTestId(`guardians-child-${ID.c1}`))).toContain("Bob Rivera");
    expect(allText(r)).not.toMatch(/Carla|Dana Ortiz/);
    expect(r.queryByTestId("banner-retry")).not.toBeNull();
    await press(r, "banner-retry");
    expect(textOf(r.byTestId(`guardians-child-${ID.c2}`))).toContain("Carla Nguyen");
  });
});
