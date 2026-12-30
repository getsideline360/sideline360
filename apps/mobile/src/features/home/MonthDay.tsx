import { View } from "react-native";
import { makeStyles, Placeholder, Text } from "@/ui";
import { DayHeading } from "./DayHeading";
import type { FamilyEvent } from "./familyApi";
import { ScheduleRow } from "./ScheduleRow";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  root: { gap: t.space.md },
  day: { gap: t.space.sm },
}));

type MonthDayProps = {
  /** The chosen day; null while the month has none. */
  day: string | null;
  today: string;
  rows: readonly FamilyEvent[];
  /** The shown month has no events (so far). */
  empty: boolean;
  /** The first read is on its way. */
  loading: boolean;
  /** More pages of the month are on their way. */
  filling: boolean;
  /** The whole month is in. */
  known: boolean;
  /** False for a family with one child: rows show no marks. */
  marks: boolean;
  slots: ReadonlyMap<string, number>;
  refFor: (e: FamilyEvent) => (node: unknown) => void;
  rowId: (e: FamilyEvent) => string;
  onOpen: (e: FamilyEvent) => void;
};

/** What Month shows under its grid: the chosen day's heading and rows, drawn as the list draws them, or that there are none. */
export function MonthDay({
  day,
  today,
  rows,
  empty,
  loading,
  filling,
  known,
  marks,
  slots,
  refFor,
  rowId,
  onOpen,
}: MonthDayProps) {
  const styles = useStyles();
  const nothingThisDay = known && day !== null && !empty && rows.length === 0;
  return (
    <View style={styles.root}>
      {day !== null && (rows.length > 0 || nothingThisDay) ? (
        <View style={styles.day}>
          <DayHeading date={day} today={today} testID="schedule-month-day-heading" />
          {rows.map((e) => (
            <ScheduleRow
              key={e.id}
              event={e}
              marks={marks}
              slots={slots}
              answers={false}
              rowRef={refFor(e)}
              testID={rowId(e)}
              onPress={() => onOpen(e)}
            />
          ))}
        </View>
      ) : null}
      {loading || filling ? <Placeholder rows={3} /> : null}
      {known && (day === null || empty) ? (
        <View testID="schedule-month-empty">
          <Text tone="muted">{SCHEDULE_VIEW.nothingThisMonth}</Text>
        </View>
      ) : null}
      {nothingThisDay ? (
        <View testID="schedule-month-empty">
          <Text tone="muted">{SCHEDULE_VIEW.nothingThisDay}</Text>
        </View>
      ) : null}
    </View>
  );
}
