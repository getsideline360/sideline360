/**
 * 157 review: one team's chat open in two places shares one read of the cards' answers (`useEventAnswers`), and the list
 * stays at its end when a row grows under a reader who is there (`PostList`).
 */
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, userEvent } from "@testing-library/react-native";
import { ScrollView, Text, View } from "react-native";
import { PostList } from "@/features/chat/PostList";
import { useEventAnswers } from "@/features/chat/useEventAnswers";
import { useAnswer } from "@/features/home/useAnswer";
import { Tappable } from "@/ui";
import { freezeToday, newApi } from "../_support";
import { CH, chatPost, navyChat } from "../fake-api/chat";
import { EV, ev } from "../fake-api/schedules";
import { ID as FID } from "../fixtures";
import { renderApp } from "../render";

freezeToday("2027-09-11");

const IDS = [EV(4), EV(7)] as const;
const events = IDS.map((_, i) => ({
  ...ev(i === 0 ? 4 : 7, { date: "2027-09-14", startTime: "18:00" }),
  team: { id: CH.navy, name: "3rd–4th Navy" },
  orgToday: "2027-09-11",
  children: [{ id: FID.c1, name: "Sam", going: null }],
}));
const card = (id: string) => ({
  id,
  kind: "practice" as const,
  date: "2027-09-14",
  startTime: "18:00",
  endsAt: "2099-09-17T00:30:00Z",
  location: "Field 2",
  cancelled: false,
  ended: false,
  arriveTime: null,
  opponent: null,
  homeAway: null,
  changed: false,
  was: null,
  cancel: null,
});

function Room({ eventId }: { eventId: string }) {
  const { answers } = useEventAnswers(CH.navy, [eventId], eventId);
  return answers.has(eventId) ? <View testID={`has-${eventId}`} /> : null;
}
function Save() {
  const { answer } = useAnswer(IDS[0], "2027-09-14T23:00:00.000Z");
  return (
    <Tappable label="save" testID="save" onPress={() => answer([{ childId: FID.c1, going: true }])}>
      <Text>save</Text>
    </Tappable>
  );
}

describe("[157 A3] two rooms of one team", () => {
  it("each keeps its events' answers after a save reads them again", async () => {
    const api = navyChat(
      newApi({ family: { events } }),
      IDS.map((id, i) => ({ ...chatPost({ n: i + 1 }), event: card(id) })),
    );
    const r = await renderApp(
      <>
        <Room eventId={IDS[0]} />
        <Room eventId={IDS[1]} />
        <Save />
      </>,
      { api },
    );
    for (const id of IDS) expect(r.queryByTestId(`has-${id}`)).not.toBeNull();
    await userEvent.press(r.byTestId("save"));
    await r.settle();
    for (const id of IDS) expect(r.queryByTestId(`has-${id}`)).not.toBeNull();
  });
});

describe("[157 A2] the list and a row that grows", () => {
  const list = async () => {
    const toEnd = jest.spyOn(
      (ScrollView as unknown as { prototype: { scrollToEnd: () => void } }).prototype,
      "scrollToEnd",
    );
    const r = await renderApp(
      <PostList
        rows={[{ kind: "post", id: "p1", node: <View /> }]}
        today="2027-09-11"
        initialId={null}
        scrollRequest={null}
        hasOlder={false}
        loadingOlder={false}
        onOlder={() => {}}
        hasNewer={false}
        onNewer={() => {}}
        empty={false}
        emptyRef={() => {}}
      />,
      { api: newApi() },
    );
    const grow = (height: number) =>
      fireEvent(r.byTestId("chat-posts"), "contentSizeChange", 320, height);
    const scrolledTo = (y: number) =>
      fireEvent.scroll(r.byTestId("chat-posts"), {
        nativeEvent: {
          contentOffset: { x: 0, y },
          contentSize: { width: 320, height: 1000 },
          layoutMeasurement: { width: 320, height: 500 },
        },
      });
    await grow(1000);
    toEnd.mockClear();
    return { toEnd, grow, scrolledTo };
  };

  it("follows it at the end", async () => {
    const { toEnd, grow } = await list();
    await grow(1060);
    expect(toEnd).toHaveBeenCalled();
    toEnd.mockRestore();
  });

  it("leaves a reader who scrolled up where they are", async () => {
    const { toEnd, grow, scrolledTo } = await list();
    await scrolledTo(100);
    await grow(1060);
    expect(toEnd).not.toHaveBeenCalled();
    toEnd.mockRestore();
  });
});
