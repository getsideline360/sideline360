/**
 * 234 A4–A6: Account, Edit my profile and Activity live in the Home tab. Opened from Family or Chat (`openInHome`), Back returns to that
 * tab; opened from Home, Back returns to Home as before. Run in the REAL router over the real Home, Account and Activity route files,
 * with a stand-in for the Family and Chat roots.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { openInHome } from "@/features/home/openInHome";
import { freezeToday } from "../_support";
import { aliceMe } from "../fixtures";
import { renderApp } from "../render";
import { FAM, famApi } from "../schedules-support";

jest.unmock("expo-router");
freezeToday(FAM.today);

type Mod = Record<string, unknown>;
const root = (testID: string): Mod => ({ default: () => <Text testID={testID}>{testID}</Text> });
const context = () => {
  const { getMockContext } = require("expo-router/testing-library");
  return getMockContext({
    "(tabs)/home/_layout": require("@/app/(tabs)/home/_layout") as Mod,
    "(tabs)/home/index": require("@/app/(tabs)/home/index") as Mod,
    "(tabs)/home/activity/_layout": require("@/app/(tabs)/home/activity/_layout") as Mod,
    "(tabs)/home/activity/index": require("@/app/(tabs)/home/activity/index") as Mod,
    "(tabs)/home/account/_layout": require("@/app/(tabs)/home/account/_layout") as Mod,
    "(tabs)/home/account/index": require("@/app/(tabs)/home/account/index") as Mod,
    "(tabs)/home/account/edit": require("@/app/(tabs)/home/account/edit") as Mod,
    "(tabs)/kids/index": root("family-root"),
    "(tabs)/chat/index": root("chat-root"),
  });
};

type Href = Parameters<typeof openInHome>[1];
const start = async (location: string) => {
  process.env.EXPO_ROUTER_IMPORT_MODE = "sync";
  const { ExpoRoot, router } = require("expo-router");
  const api = famApi();
  api.seed({ me: aliceMe, notices: [] });
  const r = await renderApp(<ExpoRoot context={context()} location={location} />, { api });
  const open = async (href: Href, from: "family" | "chat") => {
    await act(async () => openInHome(router, href, from));
    await r.settle();
  };
  const back = async () => {
    await act(async () => router.back());
    await r.settle();
  };
  const tap = async (testID: string) => {
    const node = r.queryByTestId(testID);
    expect(node).not.toBeNull();
    await act(async () => fireEvent.press(node as NonNullable<typeof node>));
    await r.settle();
  };
  return { r, router, open, back, tap };
};

describe("[234 A4] a Home-tab page opened from another tab goes Back to that tab", () => {
  it.each([
    ["Account", "/(tabs)/home/account", "account-name", "family", "/kids", "family-root"],
    ["Activity", "/(tabs)/home/activity", "activity-title", "family", "/kids", "family-root"],
    ["Account", "/(tabs)/home/account", "account-name", "chat", "/chat", "chat-root"],
    ["Activity", "/(tabs)/home/activity", "activity-title", "chat", "/chat", "chat-root"],
  ] as const)(
    "%s (%s) from %s: the header Back lands there",
    async (_n, href, marker, from, at, rootId) => {
      const { r, open, tap } = await start(at);
      await open(href, from);
      expect(r.queryByTestId(marker)).not.toBeNull();
      await tap("back-to-home");
      expect(r.queryByTestId(rootId)).not.toBeNull();
      expect(r.queryByTestId(marker)).toBeNull();
    },
  );

  it("the page is gone from Home's stack afterwards: Home shows Home", async () => {
    const { r, router, open, back } = await start("/kids");
    await open("/(tabs)/home/account", "family");
    await back();
    expect(r.queryByTestId("family-root")).not.toBeNull();
    await act(async () => router.navigate("/(tabs)/home"));
    await r.settle();
    expect(r.queryByTestId("home-title")).not.toBeNull();
    expect(r.queryByTestId("account-name")).toBeNull();
  });
});

describe("[234 review fix] only an unbroken visit returns to the opening tab", () => {
  it("once the page has lost focus and got it back, Back is the plain Back to Home", async () => {
    const { r, router, open, back } = await start("/home");
    await open("/(tabs)/home/account", "family");
    // The real case is a tap on another tab; here another page over it takes the focus the same way.
    await act(async () => router.push("/(tabs)/home/activity"));
    await r.settle();
    expect(r.queryByTestId("activity-title")).not.toBeNull();
    await back();
    expect(r.queryByTestId("account-name")).not.toBeNull();
    await back();
    expect(r.queryByTestId("home-title")).not.toBeNull();
    expect(r.queryByTestId("family-root")).toBeNull();
  });
});

describe("[234 A5] Edit my profile opened from Family", () => {
  it("has a Back of its own, which returns to Family without showing Account", async () => {
    const { r, open, tap } = await start("/kids");
    await open("/(tabs)/home/account/edit", "family");
    expect(r.queryByTestId("edit-profile-submit")).not.toBeNull();
    await tap("back-to-home");
    expect(r.queryByTestId("family-root")).not.toBeNull();
    expect(r.queryByTestId("account-name")).toBeNull();
  });

  it("Save with nothing changed returns to Family too", async () => {
    const { r, open, tap } = await start("/kids");
    await open("/(tabs)/home/account/edit", "family");
    await tap("edit-profile-submit");
    expect(r.queryByTestId("family-root")).not.toBeNull();
    expect(r.queryByTestId("account-name")).toBeNull();
  });
});

describe("[234 A6] opened from Home, as before", () => {
  it("Account's Back returns to Home; Edit my profile's returns to Account", async () => {
    const { r, router, back, tap } = await start("/home");
    await act(async () => router.push("/(tabs)/home/account"));
    await r.settle();
    await act(async () => router.push("/(tabs)/home/account/edit"));
    await r.settle();
    expect(r.queryByTestId("edit-profile-submit")).not.toBeNull();
    await back();
    expect(r.queryByTestId("account-name")).not.toBeNull();
    await tap("back-to-home");
    expect(r.queryByTestId("home-title")).not.toBeNull();
    expect(r.queryByTestId("family-root")).toBeNull();
  });

  it("a mark is used once: the next visit from Home goes Back to Home", async () => {
    const { r, router, open, back } = await start("/kids");
    await open("/(tabs)/home/account", "family");
    await back();
    await act(async () => router.navigate("/(tabs)/home"));
    await act(async () => router.push("/(tabs)/home/account"));
    await r.settle();
    await back();
    expect(r.queryByTestId("home-title")).not.toBeNull();
    expect(r.queryByTestId("family-root")).toBeNull();
  });
});
