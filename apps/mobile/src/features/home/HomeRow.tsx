import { timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { View } from "react-native";
import { cancelledLine } from "@/features/schedules/wording";
import { Icon, makeStyles, Tappable, Text } from "@/ui";
import { ChildMarks } from "./ChildMarks";
import type { FamilyEvent } from "./familyApi";
import { useHomeCardStyles } from "./HomeSection";
import {
  arriveLine,
  changeNotice,
  childNames,
  dateBlock,
  dateTile,
  eventName,
  spokenChange,
  unbroken,
  whenLine,
} from "./wording";

const ROW_MAX_FONT_SCALE = 2;

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    paddingVertical: t.space.sm + t.space.xs / 2,
    paddingHorizontal: t.space.md,
  },
  tile: {
    minWidth: home.size.dateTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    padding: t.space.xs,
  },
  // Anton's line box is tall (so nothing clips); the tile closes up round the figure.
  day: { marginTop: -t.space.sm, marginBottom: -t.space.xs },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: home.size.rowText, gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
}));

/** What a screen reader hears for a row: the day, children, state, event (`name`, as the row shows it), time and place. */
export function rowLabel(e: FamilyEvent, name = eventName(e)): string {
  const block = dateBlock(e.date);
  return [
    `${block.weekday} ${block.day}`,
    childNames(e),
    e.cancelled ? cancelledLine(e.cancelled) : spokenChange(e),
    name,
    timeLabel(e.startTime),
    !e.cancelled && e.arriveTime ? arriveLine(e.arriveTime) : null,
    e.location,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");
}

/**
 * One event in Changes or Coming up (060): date tile, name, what changed in words with an icon, the time, and the
 * children's marks. The row opens the event.
 */
export function HomeRow({
  event,
  first,
  slots,
  onPress,
  rowRef,
  testID,
}: {
  event: FamilyEvent;
  first: boolean;
  slots: ReadonlyMap<string, number>;
  onPress: () => void;
  rowRef: (node: unknown) => void;
  testID: string;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const tile = dateTile(event.date);
  const cancelled = event.cancelled;
  const change = cancelled ? null : changeNotice(event);
  const hide = {
    importantForAccessibility: "no",
    maxFontSizeMultiplier: ROW_MAX_FONT_SCALE,
  } as const;
  return (
    <Tappable ref={rowRef} label={rowLabel(event)} onPress={onPress} testID={testID}>
      <View style={[styles.row, !first && card.divider]}>
        <View style={styles.tile}>
          <Text variant="caption" strong color="onStatusInfo" {...hide}>
            {tile.month}
          </Text>
          <View style={styles.day}>
            <Text variant="heading" {...hide}>
              {tile.day}
            </Text>
          </View>
        </View>
        <View style={styles.text}>
          <Text variant="label" struck={cancelled !== null} {...hide}>
            {eventName(event)}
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
          <Text variant="caption" tone="muted" {...hide}>
            {cancelled ? whenLine({ ...event, arriveTime: null }) : whenLine(event)}
          </Text>
        </View>
        <ChildMarks event={event} slots={slots} size={home.size.mark} shaped />
      </View>
    </Tappable>
  );
}
