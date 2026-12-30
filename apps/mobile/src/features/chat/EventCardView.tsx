import { timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { ChildMark, Icon, makeStyles, Tappable, Text } from "@/ui";
import {
  type CardEvent,
  cardArrive,
  cardDate,
  cardDay,
  cardLine,
  cardName,
  cardSpoken,
  isFull,
} from "./eventCard";
import type { TeamKid } from "./useTeamKids";
import { EVENT_CARD } from "./wording";

/** From this text size the words go under the tile and marks, at the card's full width (as Schedule's row). */
const STACK_FROM_FONT_SCALE = 1.5;

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    padding: t.space.md,
    borderTopWidth: t.size.hairline,
    borderTopColor: home.color.rowLine,
    backgroundColor: t.color.surface,
  },
  stack: { flexDirection: "column" as const, alignItems: "stretch" as const, gap: t.space.sm },
  head: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: t.space.sm,
  },
  // Schedule's start-time tile (145).
  tile: {
    minWidth: home.size.timeTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    padding: t.space.xs,
  },
  changed: { backgroundColor: home.color.changedTile },
  grey: { backgroundColor: home.color.cancelledTile },
  // Anton's line box is tall (so nothing clips); the tile closes up round the figure.
  figure: { marginTop: -t.space.sm, marginBottom: -t.space.xs },
  words: { flex: 1, gap: t.space.xs / 2 },
  wordsStacked: { gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
  marks: { flexDirection: "row" as const, alignSelf: "flex-start" as const, gap: t.space.xs },
  gone: {
    minHeight: t.size.minTapTarget,
    justifyContent: "center" as const,
    padding: t.space.md,
    borderTopWidth: t.size.hairline,
    borderTopColor: home.color.rowLine,
    backgroundColor: t.color.surface,
  },
}));

/** `event` with "Ended" turned on when its end passes while the room is open: nothing else would tell the room (036 A1). */
export function useEnding<E extends CardEvent>(event: E | null): E | null {
  const endsAt = event && isFull(event) && !event.ended ? Date.parse(event.endsAt) : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const left = endsAt - Date.now();
    if (left > MAX_TIMER_MS) return;
    const timer = setTimeout(() => setNow(Math.max(Date.now(), endsAt)), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [endsAt]);
  return event && endsAt !== null && endsAt <= now ? { ...event, ended: true } : event;
}
/** The longest wait `setTimeout` takes (about 24 days). */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * The event a message is about (036; the look of 118a; 179): a time tile, the event by its opponent, what happened to it, the day and when to arrive, the place and the
 * marks of the adult's children on the team. A changed one is amber with an icon and words, a cancelled one is crossed out with its
 * reason, an ended one is grey. It sits inside the labelled post, which says all of it and has an "Open the event" action
 * (`accessible={false}` here, like the quote). No `onPress`: a reader with no page for it.
 */
export function EventCard({
  postId,
  event,
  today,
  kids,
  going = 0,
  onPress,
  onLongPress,
  onHeight,
}: {
  postId: string;
  event: CardEvent;
  today: string;
  kids: readonly TeamKid[];
  /** 157: how many children on the team are going; 0: nothing is said. */
  going?: number;
  onPress?: (() => void) | undefined;
  onLongPress?: (() => void) | undefined;
  /** How tall the card is, so the line left in its place keeps it (036 A2). */
  onHeight?: (height: number) => void;
}) {
  const styles = useStyles();
  const stacked = useWindowDimensions().fontScale >= STACK_FROM_FONT_SCALE;
  const full = isFull(event) ? event : null;
  const line = full ? cardLine(full) : null;
  const state = line?.state ?? "place";
  const cancelled = state === "cancelled";
  const quiet = cancelled || state === "ended";
  const changed = state === "changed";
  const testID = `chat-event-card-${postId}`;
  const arrive = cardArrive(event);

  // A post still being sent has only the event's day.
  const [figure, under] = full
    ? timeLabel(full.startTime).split(" ")
    : [cardDay(event.date).day, cardDay(event.date).weekday];
  const tile = (
    <View style={[styles.tile, changed && styles.changed, quiet && styles.grey]}>
      <View style={styles.figure}>
        <Text variant="heading" tone={quiet ? "muted" : "default"} struck={cancelled}>
          {figure}
        </Text>
      </View>
      <Text
        variant="caption"
        strong
        color={quiet ? "textMuted" : changed ? "onStatusWarning" : "onStatusInfo"}
      >
        {under}
      </Text>
    </View>
  );
  const marks =
    kids.length === 0 ? null : (
      <View style={styles.marks} accessible={false} importantForAccessibility="no-hide-descendants">
        {kids.map((k) => (
          <ChildMark
            key={k.id}
            name={k.name}
            colorSlot={k.colorSlot}
            size={home.size.mark}
            shaped
            grows
            testID={`${testID}-mark-${k.id}`}
          />
        ))}
      </View>
    );
  const words = (
    <View style={stacked ? styles.wordsStacked : styles.words}>
      <Text variant="label" tone={quiet ? "muted" : "default"} struck={cancelled}>
        {cardName(event)}
      </Text>
      {line && state !== "place" ? (
        <View style={styles.status}>
          {state === "ended" ? null : (
            <Icon name={state} color={cancelled ? "onStatusDanger" : "onStatusWarning"} small />
          )}
          <View style={styles.grow}>
            <Text
              variant="caption"
              strong
              color={cancelled ? "onStatusDanger" : changed ? "onStatusWarning" : "textMuted"}
            >
              {line.text}
              {line.was ? (
                <>
                  {EVENT_CARD.was}
                  <Text variant="caption" strong color="onStatusWarning" struck>
                    {line.was}
                  </Text>
                </>
              ) : null}
            </Text>
          </View>
        </View>
      ) : null}
      <Text variant="caption" tone="muted">
        {arrive ? `${cardDate(event.date, today)} · ${arrive}` : cardDate(event.date, today)}
      </Text>
      {full && !cancelled ? (
        <Text variant="caption" tone="muted">
          {going > 0 && state !== "ended"
            ? `${full.location} · ${EVENT_CARD.going(going)}`
            : full.location}
        </Text>
      ) : null}
    </View>
  );
  const content = (
    <View
      style={[styles.card, stacked && styles.stack]}
      onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}
      {...(onPress ? null : { testID })}
    >
      {stacked ? (
        <>
          <View style={styles.head}>
            {tile}
            {marks}
          </View>
          {words}
        </>
      ) : (
        <>
          {tile}
          {words}
          {marks}
        </>
      )}
    </View>
  );
  if (!onPress) return content;
  return (
    <Tappable
      label={cardSpoken(event, going)}
      accessible={false}
      onPress={onPress}
      onLongPress={onLongPress}
      testID={testID}
    >
      {content}
    </Tappable>
  );
}

/** Where a card was, when its event is deleted while the room is open: at least its height, so nothing moves (036 A2). */
export function EventGone({
  postId,
  text,
  height,
}: {
  postId: string;
  text: string;
  height: number;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.gone, { minHeight: height }]} testID={`chat-event-gone-${postId}`}>
      <Text variant="caption" tone="muted">
        {text}
      </Text>
    </View>
  );
}
