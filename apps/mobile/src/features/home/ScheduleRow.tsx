import { timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { useWindowDimensions, View } from "react-native";
import { cancelledLine } from "@/features/schedules/wording";
import { Icon, makeStyles, Tappable, Text } from "@/ui";
import { AnswerBar } from "./AnswerBar";
import { ChildMarks } from "./ChildMarks";
import type { FamilyEvent } from "./familyApi";
import { rowLabel } from "./HomeRow";
import { useHomeCardStyles } from "./HomeSection";
import { arriveLine, cardName, changeNotice, unbroken } from "./wording";

const ROW_MAX_FONT_SCALE = 2;
/** From this text size the words go under the tile and marks, at the card's full width. */
const STACK_FROM_FONT_SCALE = 1.5;

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: home.size.scheduleRow,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    paddingVertical: t.space.sm + t.space.xs / 2,
    paddingHorizontal: t.space.md,
  },
  stack: { flexDirection: "column" as const, alignItems: "stretch" as const, gap: t.space.sm },
  head: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: t.space.sm,
  },
  tile: {
    minWidth: home.size.timeTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    padding: t.space.xs,
  },
  changed: { backgroundColor: home.color.changedTile },
  cancelled: { backgroundColor: home.color.cancelledTile },
  // Anton's line box is tall (so nothing clips); the tile closes up round the figure.
  time: { marginTop: -t.space.sm, marginBottom: -t.space.xs },
  text: { flex: 1, gap: t.space.xs / 2 },
  textStacked: { gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
}));

/**
 * One event on Schedule's list (145), a card under its day's heading: the start-time tile, the name, what changed in words with an icon,
 * one line with the arrive time and place, and the children's marks when `marks`. The names are spoken, not shown. A row opens the event.
 * Under it, outside what a tap opens, the Going / Not going bar (146); a cancelled event has none. Where children share an event
 * the bar shows their marks, so the row does not.
 */
export function ScheduleRow({
  event,
  marks,
  slots,
  onPress,
  rowRef,
  testID,
  answers = true,
}: {
  event: FamilyEvent;
  /** False for a family with one child: there is nobody to tell apart. */
  marks: boolean;
  slots: ReadonlyMap<string, number>;
  onPress: () => void;
  rowRef: (node: unknown) => void;
  testID: string;
  /** False on Month's day rows: the Going / Not going bar is on the list only for now (146, out of scope). */
  answers?: boolean;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const stacked = useWindowDimensions().fontScale >= STACK_FROM_FONT_SCALE;
  const cancelled = event.cancelled;
  const change = cancelled ? null : changeNotice(event);
  const newTime = !cancelled && event.changed?.was.startTime !== undefined;
  const [time, half] = timeLabel(event.startTime).split(" ");
  const hide = {
    importantForAccessibility: "no",
    maxFontSizeMultiplier: ROW_MAX_FONT_SCALE,
  } as const;

  const tile = (
    <View style={[styles.tile, newTime && styles.changed, cancelled && styles.cancelled]}>
      <View style={styles.time}>
        <Text
          variant="heading"
          tone={cancelled ? "muted" : "default"}
          struck={cancelled !== null}
          {...hide}
        >
          {time}
        </Text>
      </View>
      <Text
        variant="caption"
        strong
        color={cancelled ? "textMuted" : newTime ? "onStatusWarning" : "onStatusInfo"}
        {...hide}
      >
        {half}
      </Text>
    </View>
  );
  const inBar = answers && !cancelled && event.children.length > 1;
  const childMarks =
    marks && !inBar ? <ChildMarks event={event} slots={slots} size={home.size.mark} grows /> : null;
  const words = (
    <View style={stacked ? styles.textStacked : styles.text}>
      <Text variant="label" struck={cancelled !== null} {...hide}>
        {cardName(event)}
      </Text>
      {cancelled ? (
        <View style={styles.status}>
          <Icon name="cancelled" color="onStatusDanger" small />
          <View style={styles.grow}>
            <Text variant="caption" strong color="onStatusDanger" {...hide}>
              {cancelledLine(cancelled)}
            </Text>
          </View>
        </View>
      ) : null}
      {change ? (
        <View style={styles.status}>
          <Icon name="move" color="onStatusWarning" small />
          <View style={styles.grow}>
            <Text variant="caption" strong color="onStatusWarning" {...hide}>
              {change.headline}
              {change.was === null ? null : (
                <>
                  {" · was "}
                  <Text variant="caption" strong color="onStatusWarning" struck {...hide}>
                    {unbroken(change.was)}
                  </Text>
                </>
              )}
            </Text>
          </View>
        </View>
      ) : null}
      {cancelled ? null : (
        <Text variant="caption" tone="muted" {...hide}>
          {event.arriveTime
            ? `${unbroken(arriveLine(event.arriveTime))} · ${event.location}`
            : event.location}
        </Text>
      )}
    </View>
  );
  return (
    <View style={card.card}>
      <Tappable
        ref={rowRef}
        label={rowLabel(event, cardName(event))}
        onPress={onPress}
        testID={testID}
      >
        <View style={[styles.row, stacked && styles.stack]}>
          {stacked ? (
            <>
              <View style={styles.head}>
                {tile}
                {childMarks}
              </View>
              {words}
            </>
          ) : (
            <>
              {tile}
              {words}
              {childMarks}
            </>
          )}
        </View>
      </Tappable>
      {cancelled || !answers ? null : <AnswerBar event={event} slots={slots} />}
    </View>
  );
}
