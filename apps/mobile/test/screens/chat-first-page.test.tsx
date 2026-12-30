/**
 * 118b The Chat tab's first page (`@/app/(tabs)/chat/index`, `ChatFirstPage`): one current chat or several (A1, A2), archived left out
 * and the empty page (A7), the club header and its title (A3), the header and the keyboard (A5), and the stack after a notification and
 * after a lost chat (A8). Ids: chat-list, chat-room, chat-room-back, chat-heading (the header's title), chat-admin, chat-bell,
 * chat-avatar, chat-empty, chat-notice.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, userEvent } from "@testing-library/react-native";
import { Keyboard } from "react-native";
import ChatRoom from "@/app/(tabs)/chat/[teamId]";
import ChatIndex from "@/app/(tabs)/chat/index";
import Resolver from "@/app/(tabs)/chat/open/[postId]";
import { itIsAccessibleLargest, newApi, press, textOf } from "../_support";
import { adminMe } from "../admin-fixtures";
import { CH, type ChatApi, chatPost, navyChat, PID, roomRow } from "../fake-api/chat";
import { aliceMe } from "../fixtures";
import { leaveTab, pushOver, renderApp, setScreenFocused } from "../render";
import { applyNav } from "../stack-sim";

const CHAT = "/(tabs)/chat";
const navy = roomRow();
const gold = roomRow({ teamId: CH.gold, teamName: "3rd–4th Gold" });
const old = roomRow({ teamId: CH.wimberley, teamName: "5th Red", archived: true });

const world = (
  active: ReturnType<typeof roomRow>[],
  { archived = [] as ReturnType<typeof roomRow>[], me = aliceMe } = {},
): ChatApi => {
  const api = navyChat(newApi({ me }), [chatPost({ n: 1 }), chatPost({ n: 2 })]);
  api.chat.list = { active, archived };
  return api;
};
const open = (api: ChatApi, extra = {}) => renderApp(<ChatIndex />, { api, ...extra });
type Rendered = Awaited<ReturnType<typeof open>>;
const isList = (r: Rendered) => r.queryByTestId("chat-list") !== null;
const isRoom = (r: Rendered) => r.queryByTestId("chat-room") !== null;
/** Another tab, then back to this one. */
const revisit = async (r: Rendered, at?: { covered: boolean }) => {
  await leaveTab(at);
  await r.nav.refocus();
  await r.settle();
};

describe("[A1, A2] one current chat or several", () => {
  it("two current chats: the list", async () => {
    const r = await open(world([navy, gold]));
    expect(isList(r)).toBe(true);
    expect(isRoom(r)).toBe(false);
  });

  it("one current chat: its room, with no Back and the club header", async () => {
    const r = await open(world([navy]));
    expect(isRoom(r)).toBe(true);
    expect(isList(r)).toBe(false);
    expect(r.queryByTestId("chat-room-title")).not.toBeNull();
    expect(r.queryByTestId("chat-room-back")).toBeNull();
    expect(r.queryByTestId("chat-bell")).not.toBeNull();
  });

  it("a room opened from the list keeps Back and has no club header", async () => {
    const r = await renderApp(<ChatRoom />, {
      api: world([navy, gold]),
      params: { teamId: CH.navy },
    });
    expect(r.queryByTestId("chat-room-back")).not.toBeNull();
    expect(r.queryByTestId("chat-bell")).toBeNull();
  });

  it("an archived chat doesn't count: one current and one archived is the room", async () => {
    const r = await open(world([navy], { archived: [old] }));
    expect(isRoom(r)).toBe(true);
  });

  it("archived chats are not on the list", async () => {
    const r = await open(world([navy, gold], { archived: [old] }));
    expect(r.queryByTestId(`chat-room-row-${CH.wimberley}`)).toBeNull();
  });
});

describe("[A7] no current chat", () => {
  it("only archived chats: the empty page, without admin mode for a parent", async () => {
    const r = await open(world([], { archived: [old] }));
    expect(r.view.queryAllByTestId(/^chat-room-row-/)).toHaveLength(0);
    expect(textOf(r.byTestId("chat-empty"))).not.toMatch(/admin mode/);
  });

  it("an admin keeps the sentence about admin mode", async () => {
    const r = await open(world([], { me: adminMe(1) }));
    expect(textOf(r.byTestId("chat-empty"))).toMatch(/admin mode/);
  });
});

describe("[A3] the club header", () => {
  it("is titled with the club when every chat is in one club", async () => {
    const r = await open(world([navy, gold]));
    expect(textOf(r.byTestId("chat-heading"))).toBe(navy.orgName);
  });

  it("is titled 'Chat' across two clubs", async () => {
    const r = await open(world([navy, { ...gold, orgName: "Wimberley Youth League" }]));
    expect(textOf(r.byTestId("chat-heading"))).toBe("Chat");
  });

  it("has the Admin chip for admins only, which switches to admin mode", async () => {
    const parent = await open(world([navy, gold]));
    expect(parent.queryByTestId("chat-admin")).toBeNull();
    const admin = await open(world([navy, gold], { me: adminMe(1) }));
    await press(admin, "chat-admin");
    expect(admin.router.calls.map((c) => c.method)).toEqual(["navigate", "dismissAll"]);
  });

  it("opens Activity and Account once each, on Home's root, however often it is tapped", async () => {
    const r = await open(world([navy, gold]));
    const HOME = "/(tabs)/home";
    await press(r, "chat-avatar");
    const once = applyNav([HOME], r.router.calls, { crossTab: true });
    expect(once).toEqual([HOME, `${HOME}/account`]);
    let seen = r.router.calls.length;
    await press(r, "chat-avatar");
    expect(applyNav(once, r.router.calls.slice(seen), { crossTab: true })).toEqual(once);
    seen = r.router.calls.length;
    await press(r, "chat-bell");
    expect(applyNav(once, r.router.calls.slice(seen), { crossTab: true })).toEqual([
      HOME,
      `${HOME}/activity`,
    ]);
    expect(r.router.calls.at(-1)).toMatchObject({ method: "push", withAnchor: true });
  });

  it("[A5] steps aside while the keyboard is up, and the team's name stays", async () => {
    const listeners = new Map<string, () => void>();
    const spy = jest.spyOn(Keyboard, "addListener").mockImplementation(((
      event: string,
      listener: () => void,
    ) => {
      listeners.set(event, listener);
      return { remove: () => {} };
    }) as never);
    try {
      const r = await open(world([navy]));
      await act(async () => listeners.get("keyboardWillShow")?.());
      expect(r.queryByTestId("chat-bell")).toBeNull();
      expect(r.queryByTestId("chat-room-title")).not.toBeNull();
      await act(async () => listeners.get("keyboardWillHide")?.());
      expect(r.queryByTestId("chat-bell")).not.toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
});

describe("the page doesn't change under the user", () => {
  it("two chats becoming one stays a list on Back, and is the room on the next visit", async () => {
    const api = world([navy, gold]);
    const r = await open(api);
    await userEvent.press(r.byTestId(`chat-room-row-${CH.navy}`));
    api.chat.list = { active: [navy], archived: [] };
    await r.nav.refocus(); // Back from the room
    await r.settle();
    expect(isRoom(r)).toBe(false);
    expect(r.queryByTestId(`chat-room-row-${CH.navy}`)).not.toBeNull();
    await revisit(r);
    expect(isRoom(r)).toBe(true);
  });

  it("leaving the tab with a room open over the list doesn't count: Back still lands on the list", async () => {
    const api = world([navy, gold]);
    const r = await open(api);
    api.chat.list = { active: [navy], archived: [] };
    await revisit(r, { covered: true });
    expect(isRoom(r)).toBe(false);
  });

  it("the one room stays through a second chat appearing, until the next visit", async () => {
    const api = world([navy]);
    const r = await open(api);
    api.chat.list = { active: [navy, gold], archived: [] };
    await act(async () => {
      await r.queryClient.invalidateQueries({ queryKey: ["chat", "rooms"] });
    });
    await r.settle();
    expect(isRoom(r)).toBe(true);
    await revisit(r);
    expect(isList(r)).toBe(true);
  });

  it("no room is mounted while the page has never been in front", async () => {
    const api = world([navy]);
    api.setOffline(true);
    const r = await open(api);
    await setScreenFocused(false); // a screen over it before the rooms arrive
    api.setOffline(false);
    await act(async () => {
      await r.queryClient.invalidateQueries({ queryKey: ["chat", "rooms"] });
    });
    await r.settle();
    expect(isRoom(r)).toBe(false);
    await setScreenFocused(true);
    expect(isRoom(r)).toBe(true);
  });
});

describe("a screen opened over the page while the tab is away", () => {
  it("Back from it never chooses the page again", async () => {
    const api = world([navy, gold]);
    const r = await open(api);
    api.chat.list = { active: [navy], archived: [] };
    await leaveTab();
    await pushOver(); // a notification
    await setScreenFocused(true); // Back
    await r.settle();
    expect(isRoom(r)).toBe(false);
  });
});

describe("lost access found under another screen", () => {
  it("a refused send waits until the page is in front again", async () => {
    const api = world([navy]);
    const r = await open(api);
    let release = () => {};
    api.chat.hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    await fireEvent.changeText(r.byTestId("chat-composer"), "On my way");
    await press(r, "chat-send");
    await setScreenFocused(false);
    api.chat.setAccess(CH.navy, "gone");
    api.chat.list = { active: [], archived: [] };
    await act(async () => release());
    await r.settle();
    expect(r.router.calls).toEqual([]);
    await setScreenFocused(true);
    await r.settle();
    expect(r.router.calls.map((c) => c.method)).toEqual(["dismissTo"]);
  });
});

describe("[A8] the stack", () => {
  it("a notification for the one chat opens in the first page, never a second copy of the room", async () => {
    const api = world([navy]);
    const page = await open(api);
    const resolver = await renderApp(<Resolver />, { api, params: { postId: PID(2) } });
    const stack = applyNav([CHAT, `${CHAT}/open/${PID(2)}`], resolver.router.calls);
    expect(stack).toEqual([CHAT]);
    await page.settle();
    expect(api.calls.some((c) => c.path.includes(PID(2)) && c.path.includes("/posts?"))).toBe(true);
  });

  it("a notification with several chats puts its chat over the list, and Back lands there", async () => {
    const api = world([navy, gold]);
    const resolver = await renderApp(<Resolver />, { api, params: { postId: PID(2) } });
    const stack = applyNav([CHAT, `${CHAT}/open/${PID(2)}`], resolver.router.calls);
    expect(stack).toEqual([CHAT, `${CHAT}/${CH.navy}?at=${PID(2)}`]);
    expect(applyNav(stack, [{ method: "back", href: null }])).toEqual([CHAT]);
  });

  it("losing the chat that is the first page shows what is left, with the sentence, and one Chat page", async () => {
    const api = world([navy]);
    const r = await open(api);
    api.chat.setAccess(CH.navy, "gone");
    api.chat.list = { active: [], archived: [] };
    await act(async () => {
      await r.queryClient.invalidateQueries({ queryKey: ["chat", "room", CH.navy] });
    });
    await r.settle();
    expect(isRoom(r)).toBe(false);
    expect(r.queryByTestId("chat-empty")).not.toBeNull();
    expect(r.queryByTestId("chat-notice")).not.toBeNull();
    expect(applyNav([CHAT], r.router.calls)).toEqual([CHAT]);
  });
});

itIsAccessibleLargest(
  "[118b A9]",
  "the one chat as the first page",
  ({ scheme, viewport, fontScale }) =>
    open(world([navy]), { scheme, viewport, ...(fontScale ? { fontScale } : null) }),
);
