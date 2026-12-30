/**
 * T051 [US2] The child sheet: `@/app/(tabs)/kids/[childId]/index`, params `{ childId }`, and what its Guardians row opens.
 * FR-019/FR-020 (same details for every guardian; no phone/email), FR-033 ("Guardian" for a blank relationship), US2-1/US2-8 (a waiting
 * invite), FR-031 (focus the child's name heading), FR-021/SC-003 (404 handling), 018 FR-002 (switcher).
 * 119b: guardians and their controls moved to "<child>'s guardians" (guardians-page.test.tsx holds who sees what and the limit), Withdraw
 * to More options; "+ Add", the quick actions and See schedule are gone.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { act } from "@testing-library/react-native";
import Guardians from "@/app/(tabs)/kids/[childId]/guardians";
import ChildProfile from "@/app/(tabs)/kids/[childId]/index";
import { SIZE_LABELS } from "@/features/registration/detailsWording";
import type { FakeApi } from "../_helpers";
import { allText, itIsAccessible, LARGEST_TEXT, newApi, press, textOf } from "../_support";
import { harness } from "../fake-api/harness";
import { changeParams } from "../fake-api/mocks/expo-router";
import { NY, signUpItem } from "../fake-api/needs-you";
import { childDetails, registrationApi } from "../fake-api/registrations";
import { ev, ID as SID, schedulesOn } from "../fake-api/schedules";
import { activityFeed, aliceMe, c1AsAlice, c1AsBob, c2AsAlice, ID, openInvite } from "../fixtures";
import { createFakeDevice, renderApp } from "../render";

const asAlice = () =>
  registrationApi(
    {
      me: aliceMe,
      children: [c1AsAlice(), c2AsAlice()] as never,
      activity: { [ID.c1]: activityFeed(7) },
    },
    { childItems: { [ID.c1]: [], [ID.c2]: [] } },
  );
const asBob = () =>
  registrationApi(
    { me: aliceMe, children: [c1AsBob()] as never, activity: { [ID.c1]: activityFeed(7) } },
    { childItems: { [ID.c1]: [] } },
  );
const open = (api: FakeApi = asAlice(), extra = {}) =>
  renderApp(<ChildProfile />, { api, params: { childId: ID.c1 }, ...extra });

describe("[FR-031] Child profile: focus", () => {
  it("focuses the child's name heading", async () => {
    const r = await open();
    expect(r.focus.testID()).toBe("child-heading");
    expect(allText(r)).toContain("Sam");
  });

  it("returned to by Back, focus is left alone so the restored scroll position stays (opened vs returned)", async () => {
    const r = await open();
    expect(r.focus.history()).toEqual(["child-heading"]);
    await r.nav.refocus();
    expect(r.focus.history()).toEqual(["child-heading"]);
  });
});

describe("[FR-019] [FR-020] details (same for every guardian)", () => {
  it.each([
    ["managing guardian", asAlice],
    ["non-managing guardian", asBob],
  ])("%s sees the child's details and both guardians' names", async (_who, api) => {
    const r = await open(api());
    expect(textOf(r.byTestId("child-heading"))).toBe("Sam Rivera");
    expect(textOf(r.byTestId("child-born"))).toBe("April 2, 2016");
    expect(textOf(r.byTestId("child-goes-by"))).toBe("Sammy");
    const guardians = textOf(r.byTestId("child-guardians"));
    expect(guardians).toContain("Alice Rivera");
    expect(guardians).toContain("Bob Rivera");
  });

  const page = (api: FakeApi = asAlice(), childId: string = ID.c1) =>
    renderApp(<Guardians />, { api, params: { childId } });

  it("the guardians page names relationship and role, and no phone number or email (FR-020)", async () => {
    const text = allText(await page());
    expect(text).toMatch(/Mother/);
    expect(text).toMatch(/Father/);
    expect(text).toMatch(/Managing/i);
    expect(text).not.toMatch(/@/);
    expect(text).not.toMatch(/\+?1?\s?\(?415\)?[\s-]?555/);
    expect(allText(await open())).not.toMatch(/@/);
  });

  it("[FR-033] a blank relationship reads 'Guardian'", async () => {
    const r = await page(asAlice(), ID.c2);
    expect(r.byTestId(`guardian-row-${ID.gAliceC2}`)).toBeTruthy();
    expect(allText(r)).toMatch(/Guardian/);
  });
});

describe("[US2-1] [US2-8] a waiting invite on the guardians page", () => {
  const detail = c1AsAlice({
    openInvites: [
      openInvite({ inviteId: ID.invite1, inviteeName: "Carlos Mendez", status: "pending" }),
    ],
  });
  const page = () =>
    renderApp(<Guardians />, {
      api: newApi({ me: aliceMe, children: [detail] }),
      params: { childId: ID.c1 },
    });

  it("says 'Invite pending' in words, and 'Invited, pending' to a screen reader", async () => {
    const node = (await page()).byTestId(`invite-row-${ID.invite1}`);
    expect(textOf(node)).toContain("Carlos Mendez");
    expect(textOf(node)).toContain("Invite pending");
    expect(node.props.accessibilityLabel).toMatch(/Invited, pending/);
  });

  it("opens the invite screen in manage mode (Share again / Revoke)", async () => {
    const r = await page();
    await press(r, `invite-row-${ID.invite1}`);
    expect(r.router.lastHref()).toMatch(
      new RegExp(`/kids/${ID.c1}/invite\\?.*inviteId=${ID.invite1}`),
    );
  });
});

describe("[US2-10] [FR-014] the sheet", () => {
  it.each([
    ["the managing guardian", asAlice],
    ["a non-managing guardian", asBob],
  ])(
    "%s has Edit, Guardians and More options, and no guardian controls on the sheet",
    async (_who, api) => {
      const r = await open(api());
      for (const id of ["child-edit", "child-guardians", "child-more"])
        expect(r.queryByTestId(id)).not.toBeNull();
      for (const id of [
        "child-invite",
        "child-leave",
        `guardian-row-${ID.gBobC1}`,
        `guardian-remove-${ID.gBobC1}`,
        `guardian-handoff-${ID.gBobC1}`,
      ])
        expect(r.queryByTestId(id)).toBeNull();
    },
  );

  it("Edit opens the Edit page", async () => {
    const r = await open();
    await press(r, "child-edit");
    expect(r.router.lastHref()).toMatch(new RegExp(`/kids/${ID.c1}/edit$`));
  });
});

describe("[FR-027] [018 FR-009] activity is behind More options", () => {
  it("the page holds no Activity preview; More options opens the More options page for the child", async () => {
    const r = await open();
    expect(r.queryByTestId("child-activity-section")).toBeNull();
    expect(r.queryByTestId("child-activity-see-all")).toBeNull();
    expect(r.view.queryAllByTestId(/^activity-item-/)).toHaveLength(0);
    expect(textOf(r.byTestId("child-more"))).toContain("More options");
    await press(r, "child-more");
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/${ID.c1}/more`);
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("child-more");
  });
});

describe("[FR-021] [SC-003] no access (404)", () => {
  it("a child the caller never guarded (another household's) opens nothing: back to Kids, no data", async () => {
    const r = await renderApp(<ChildProfile />, { api: asAlice(), params: { childId: ID.c3 } });
    expect(r.router.lastHref()).toMatch(/\/kids$/);
    expect(allText(r)).not.toMatch(/Jordan|Okafor/);
  });

  it("a child lost while the screen was open: next load goes to Home, drops it from the cache and announces it", async () => {
    const api = asAlice();
    const device = createFakeDevice();
    const r = await renderApp(<ChildProfile />, { api, device, params: { childId: ID.c1 } });
    api.seed({ children: [c2AsAlice()] }); // Alice was removed from Sam
    device.appState.emit("background");
    device.appState.emit("active");
    await r.settle();
    expect(r.router.lastHref()).toMatch(/\/kids$/);
    expect(r.announcements.join(" ")).toMatch(/You no longer have access to Sam/);
    expect(
      JSON.stringify(
        r.queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain("2016-04-02");
  });
});

describe("edge: no connection", () => {
  it("offline: banner with Retry, no child data; Retry shows the child", async () => {
    const api = asAlice();
    api.setOffline(true);
    const r = await open(api);
    expect(JSON.stringify(r.view.toJSON())).toMatch(/offline/i);
    expect(allText(r)).not.toMatch(/2016/);
    api.setOffline(false);
    await press(r, "banner-retry");
    expect(allText(r)).toMatch(/2016/);
  });
});

itIsAccessible("[FR-030] [US2-10]", "child profile (managing)", (v) => open(asAlice(), v));
itIsAccessible("[FR-030] [US2-10]", "child profile (non-managing)", (v) => open(asBob(), v));

/* ---- 018: the reordered page ---- */

const reg = (over: Record<string, unknown> = {}) => ({
  id: "a1000000-0000-4000-8000-000000000001",
  seasonName: "Fall 2027",
  orgName: NY.org,
  division: { name: "3rd–4th" },
  registeredBy: { name: "Alice Rivera", isMe: true },
  registeredAt: "2027-06-01T15:00:00.000Z",
  seasonStartDate: "2027-08-03",
  can: { withdraw: true },
  fee: null,
  team: { name: "3rd–4th Navy", staffGroups: [] },
  ...over,
});
/** Sam (two children) on Navy with a practice to come, and the Chargers' Spring 2028 sign-up open for Sam. */
function fullWorld({ signUps = true }: { signUps?: boolean } = {}) {
  const base = registrationApi(
    {
      me: aliceMe,
      children: [c1AsAlice(), c2AsAlice()] as never,
      activity: { [ID.c1]: activityFeed(7) },
    },
    { childItems: { [ID.c1]: [reg()] as never, [ID.c2]: [] } },
  );
  const api = schedulesOn(base, {
    guardian: {
      childId: ID.c1,
      firstName: "Sam",
      items: [
        {
          registrationId: "a1000000-0000-4000-8000-000000000001",
          team: { id: SID.navy, name: "3rd–4th Navy" },
          next: ev(1, { date: "2027-09-07" }),
          nextOpen: null,
          hasPast: false,
        },
      ],
    },
  });
  if (signUps)
    api.seed({
      family: {
        events: [],
        needsYou: [
          signUpItem({ children: [{ id: ID.c1, name: "Sammy" }] }),
          signUpItem({
            seasonId: NY.summer,
            seasonName: "Summer 2028",
            closeDate: null,
            code: NY.codeSummer,
            children: [{ id: ID.c2, name: "Maya" }],
          }),
        ],
      },
    });
  return api;
}
const posOf = (r: Awaited<ReturnType<typeof open>>, id: string) =>
  JSON.stringify(r.view.toJSON()).indexOf(`"testID":"${id}"`);

describe("[018 FR-001, 119b A6] the parts, in order", () => {
  it("name, switcher, Team, Player details, More, Done", async () => {
    const r = await open(fullWorld());
    const ids = [
      "child-heading",
      "child-switcher",
      "child-seasons-card",
      "child-next-card",
      "child-edit",
      "child-born",
      "child-details",
      "child-season-waivers",
      "child-guardians",
      "child-more",
      "child-done",
    ];
    const at = ids.map((id) => posOf(r, id));
    for (const [i, p] of at.entries()) expect([ids[i], p >= 0]).toEqual([ids[i], true]);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("right after Register the confirmation line comes first, above the name", async () => {
    const r = await open(fullWorld(), {
      params: { childId: ID.c1, registered: "a1000000-0000-4000-8000-000000000001" },
    });
    expect(posOf(r, "child-registered-banner")).toBeGreaterThanOrEqual(0);
    expect(posOf(r, "child-registered-banner")).toBeLessThan(posOf(r, "child-heading"));
  });
});

describe("[018 AS-1, AS-2, FR-002] the child switcher", () => {
  it("one button per child in the Family list's order (display name), the current one selected; no '+ Add'", async () => {
    const r = await open(fullWorld());
    const sam = r.byTestId(`child-switch-${ID.c1}`);
    const maya = r.byTestId(`child-switch-${ID.c2}`);
    expect(sam.props.accessibilityLabel).toBe("Sammy");
    expect(maya.props.accessibilityLabel).toBe("Maya");
    expect(sam.props.accessibilityState?.selected).toBe(true);
    expect(maya.props.accessibilityState?.selected).toBe(false);
    // the Family list's order (`GET /v1/children`, as the Kids list shows it)
    const listed = (
      r.queryClient.getQueryData(["children"]) as { children: { id: string }[] }
    ).children.map((c) => c.id);
    const shown = r.view
      .getAllByTestId(/^child-switch-c/)
      .map((n) => String(n.props.testID).replace("child-switch-", ""));
    expect(shown).toEqual(listed);
    expect(r.queryByTestId("child-switch-add")).toBeNull();
  });

  it("one child: no switcher", async () => {
    const r = await open(newApi({ me: aliceMe, children: [c1AsAlice()] }));
    expect(r.queryByTestId("child-switcher")).toBeNull();
    const two = await open(fullWorld());
    expect(two.queryByTestId("child-switcher")).not.toBeNull();
  });

  it("two children with the same display name show 'First Last'", async () => {
    const maya = c2AsAlice({ preferredName: "Sammy", lastName: "Rivera" });
    const r = await open(newApi({ me: aliceMe, children: [c1AsAlice(), maya] }));
    expect(r.byTestId(`child-switch-${ID.c1}`).props.accessibilityLabel).toBe("Sam Rivera");
    expect(r.byTestId(`child-switch-${ID.c2}`).props.accessibilityLabel).toBe("Maya Rivera");
  });

  it("tapping Maya swaps the child in place (setParams, no push): Maya's page, focus on her name, Sam's confirmation dropped", async () => {
    const r = await open(fullWorld(), {
      params: { childId: ID.c1, registered: "a1000000-0000-4000-8000-000000000001" },
    });
    await press(r, `child-switch-${ID.c2}`);
    expect(harness.setParams).toEqual([{ childId: ID.c2, registered: "" }]);
    expect(r.router.hrefs()).toEqual([]); // nothing pushed: Back still goes to the Family list
    const scrollTo = jest.fn();
    for (const ref of harness.scrollRefs)
      (ref.current as { scrollTo?: unknown }).scrollTo = scrollTo;
    await act(async () => {
      changeParams({ ...harness.params, childId: ID.c2, registered: "" });
    });
    await r.settle();
    expect(textOf(r.byTestId("child-heading"))).toBe("Maya Rivera");
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false }); // the new child's page starts at the top
    expect(r.focus.testID()).toBe("child-heading");
    expect(r.queryByTestId("child-registered-banner")).toBeNull();
    expect(r.byTestId(`child-switch-${ID.c2}`).props.accessibilityState?.selected).toBe(true);
  });

  it("tapping the current child does nothing", async () => {
    const r = await open(fullWorld());
    await press(r, `child-switch-${ID.c1}`);
    expect(harness.setParams).toEqual([]);
  });
});

describe("[018 AS-3, FR-003, FR-011] the name and Player details", () => {
  it("full name, date of birth, 'Goes by', and Edit spoken 'Edit details'; no grade", async () => {
    const r = await open();
    expect(textOf(r.byTestId("child-heading"))).toBe("Sam Rivera");
    expect(textOf(r.byTestId("child-born"))).toBe("April 2, 2016");
    expect(textOf(r.byTestId("child-goes-by"))).toBe("Sammy");
    const edit = r.byTestId("child-edit");
    expect(textOf(edit)).toBe("Edit");
    expect(edit.props.accessibilityLabel).toBe("Edit details");
    expect(allText(r)).not.toMatch(/Grade/);
  });

  it("without a preferred name there is no 'Goes by'", async () => {
    const r = await renderApp(<ChildProfile />, { api: asAlice(), params: { childId: ID.c2 } });
    expect(textOf(r.byTestId("child-born"))).toBe("September 30, 2019");
    expect(r.queryByTestId("child-goes-by")).toBeNull();
  });

  it("the jersey size shows when known; a failed details read leaves jersey and health out, the rest works", async () => {
    const known = asAlice();
    const none = { jersey: null, pants: null, tshirt: null, shorts: null, headIn: null };
    const rest = { heightIn: null, weightLb: null, tackleSeasons: null, jerseyNumbers: null };
    const answers = { ...none, ...rest, volunteer: null, siblingsTogether: null, jersey: "yl" };
    known.reg.details[ID.c1] = childDetails({
      last: { grade: "3", ageAsOf: "2027-09-01", answers },
    });
    expect(textOf((await open(known)).byTestId("child-jersey"))).toBe(SIZE_LABELS.yl);
    const failing = asAlice();
    failing.fail(
      "GET",
      `/v1/children/${ID.c1}/details`,
      { status: 500, code: "internal" },
      Infinity,
    );
    const r = await open(failing);
    expect(r.queryByTestId("child-jersey")).toBeNull();
    expect(r.queryByTestId("child-health")).toBeNull();
    expect(r.queryByTestId("child-born")).not.toBeNull();
    expect(r.queryByTestId("child-more")).not.toBeNull();
  });

  it("Back from Edit returns focus to Edit", async () => {
    const r = await open(fullWorld());
    await press(r, "child-edit");
    await r.nav.refocus();
    expect(r.focus.testID()).toBe("child-edit");
  });
});

describe("[018 AS-8, FR-007] open sign-ups naming this child", () => {
  it("one row per season naming the child: 'Spring 2028 sign-up closes Jan 15, 2028', the org, and Sign up (outline) opening today's sign-up page", async () => {
    const r = await open(fullWorld());
    const row = r.byTestId(`child-signup-${NY.spring}`);
    expect(textOf(row)).toContain("Spring 2028 sign-up closes Jan 15, 2028");
    expect(textOf(row)).toContain(NY.org);
    expect(r.queryByTestId(`child-signup-${NY.summer}`)).toBeNull(); // Maya's, not Sam's
    const button = r.byTestId(`child-signup-action-${NY.spring}`);
    expect(textOf(button)).toBe("Sign up");
    expect(button.props.accessibilityLabel).toBe("Sign up Sammy for Spring 2028");
    expect(posOf(r, `child-signup-${NY.spring}`)).toBeGreaterThan(posOf(r, "child-season-row"));
    await press(r, `child-signup-action-${NY.spring}`);
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/sign-up?c=${NY.code}`);
    await r.nav.refocus();
    expect(r.focus.testID()).toBe(`child-signup-action-${NY.spring}`);
  });

  it("'… sign-up is open' when the season has no close date; no 'Not signed up' line while a sign-up row is there", async () => {
    const api = registrationApi(
      { me: aliceMe, children: [c1AsAlice(), c2AsAlice()] as never },
      { childItems: { [ID.c2]: [] } },
    );
    api.seed({
      family: {
        events: [],
        needsYou: [signUpItem({ closeDate: null, children: [{ id: ID.c2, name: "Maya" }] })],
      },
    });
    const r = await renderApp(<ChildProfile />, { api, params: { childId: ID.c2 } });
    expect(textOf(r.byTestId(`child-signup-${NY.spring}`))).toContain(
      "Spring 2028 sign-up is open",
    );
    expect(r.queryByTestId("child-seasons-none")).toBeNull();
  });

  it("no registration and no sign-up: 'Not signed up for a season yet.'", async () => {
    const r = await renderApp(<ChildProfile />, {
      api: registrationApi(
        { me: aliceMe, children: [c2AsAlice()] as never },
        { childItems: { [ID.c2]: [] } },
      ),
      params: { childId: ID.c2 },
    });
    expect(textOf(r.byTestId("child-seasons-none"))).toBe("Not signed up for a season yet.");
  });
});

describe("[018 SC-002] every function is within two taps", () => {
  it("on the sheet, or one tap to the guardians page or More options", async () => {
    const r = await open(fullWorld());
    for (const id of [
      "child-season-row",
      "child-next-card",
      "child-season-waivers",
      "child-edit",
      "child-details",
      "child-guardians",
      "child-more",
    ])
      expect([id, r.queryByTestId(id) !== null]).toEqual([id, true]);
    await press(r, "child-more");
    expect(r.router.lastHref()).toBe(`/(tabs)/kids/${ID.c1}/more`);
  });
});

itIsAccessible(
  "[018 FR-013]",
  "child sheet with switcher, next event and a sign-up",
  (v) => open(fullWorld(), v),
  { fontScale: LARGEST_TEXT },
);
