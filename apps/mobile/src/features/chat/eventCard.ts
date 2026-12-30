import type { ChatPostEvent } from "@sm/contracts";
import { dayLabel, reasonLabel, timeLabel, weekdayName } from "@sm/domain";
import { arriveLine, changeNotice, spokenChange, unbroken } from "@/features/home/wording";
import type { TaggedEvent } from "./roomBelow";
import type { EventAnswer } from "./useEventAnswers";
import { EVENT_CARD } from "./wording";

/** What a card draws: a post's event, or only the tag of a post still being sent (its time and place come with the answer). */
export type CardEvent = ChatPostEvent | TaggedEvent;
export const isFull = (e: CardEvent): e is ChatPostEvent => "startTime" in e;

/** `was`: the old value of a changed event, drawn crossed out after the headline ("New time · was 5:30 PM"). */
export type CardLine = {
  state: "cancelled" | "ended" | "changed" | "place";
  text: string;
  was?: string | null;
};

/** The card's name (179): "Game vs Westlake · Home", "Game at Eastview", "Practice". A post still being sent has only the kind. */
export const cardName = (e: CardEvent): string =>
  isFull(e) && e.kind === "game" && e.opponent
    ? EVENT_CARD.game(e.opponent, e.homeAway === "away")
    : EVENT_CARD.kind[e.kind];

/** Schedule's words for what changed (179); "Changed" when the old values didn't come. */
const change = (e: ChatPostEvent) => (e.was ? { changed: { was: e.was } } : { changed: null });

/** What happened to the event, else its place (036 A1), the first that applies. "Since": only when it was cancelled after the message was written. */
export function cardLine(e: ChatPostEvent): CardLine {
  if (e.cancel) {
    const word = e.cancel.afterPost ? EVENT_CARD.sinceCancelled : EVENT_CARD.cancelled;
    return {
      state: "cancelled",
      text: `${word} · ${reasonLabel(e.cancel.reason, e.cancel.reasonText)}`,
    };
  }
  if (e.ended) return { state: "ended", text: EVENT_CARD.ended };
  if (e.changed) {
    const notice = changeNotice(change(e));
    return notice
      ? { state: "changed", text: notice.headline, was: notice.was && unbroken(notice.was) }
      : { state: "changed", text: EVENT_CARD.changed };
  }
  return { state: "place", text: e.location };
}

/** When to be there (179), unless it is cancelled: "Arrive 9:15 AM". */
export const cardArrive = (e: CardEvent): string | null =>
  isFull(e) && e.arriveTime && !e.cancel ? unbroken(arriveLine(e.arriveTime)) : null;

/** What the bar and the sheet read of a card's event and its answers (157). */
export const answerEvent = (e: ChatPostEvent, answer: EventAnswer) => ({
  id: e.id,
  startsAt: answer.startsAt,
  date: e.date,
  startTime: e.startTime,
  name: cardName(e),
  children: answer.children,
});

/** The tile of a post still being sent, which has no time yet: "Thu" and "9". */
export const cardDay = (date: string): { weekday: string; day: string } => ({
  weekday: weekdayName(date).slice(0, 3),
  day: String(Number(date.slice(8))),
});

/** The card's day line: "Today", else "Thu, Sep 9". */
export const cardDate = (date: string, today: string): string =>
  date === today ? EVENT_CARD.today : dayLabel(date);

/** All of it, for a screen reader: "Game vs Westlake · Home, Thu, Sep 9, 6:00 PM, Arrive 5:30 PM, Field 3, 14 going". No count at zero. */
export function cardSpoken(e: CardEvent, going = 0): string {
  const head = `${cardName(e)}, ${dayLabel(e.date)}`;
  if (!isFull(e)) return head;
  const line = cardLine(e);
  const status =
    line.state === "cancelled"
      ? [line.text]
      : line.state === "changed"
        ? [spokenChange(change(e)) ?? line.text]
        : line.state === "place"
          ? []
          : [EVENT_CARD[line.state]];
  const arrive = cardArrive(e);
  const count = going > 0 ? [EVENT_CARD.going(going)] : [];
  return [
    head,
    timeLabel(e.startTime),
    ...(arrive ? [arrive] : []),
    e.location,
    ...count,
    ...status,
  ].join(", ");
}
