import { dayLabel } from "@sm/domain";
import { View } from "react-native";
import { Heading, makeStyles, Placeholder, Text, ThemeProvider } from "@/ui";
import type { FamilyEvent } from "./familyApi";
import { WeekRow } from "./WeekRow";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  root: { gap: t.space.md },
  day: { gap: t.space.sm },
  block: {
    backgroundColor: t.color.surface,
    borderRadius: t.radius.lg,
    overflow: "hidden" as const,
  },
}));

type MonthDayProps = {
  /** The chosen day; null while the month has none. */
  day: string | null;
  rows: readonly FamilyEvent[];
  /** The shown month has no events (so far). */
  empty: boolean;
  /** The first read is on its way. */
  loading: boolean;
  /** More pages of the month are on their way. */
  filling: boolean;
  /** The whole month is in. */
  known: boolean;
  slots: ReadonlyMap<string, number>;
  refFor: (e: FamilyEvent) => (node: unknown) => void;
  rowId: (e: FamilyEvent) => string;
  onOpen: (e: FamilyEvent) => void;
};

/** What Month shows under its grid: the chosen day's rows, or that there are none. Direction G until its own brief (117c). */
export function MonthDay(props: MonthDayProps) {
  return (
    <ThemeProvider>
      <Content {...props} />
    </ThemeProvider>
  );
}

function Content({
  day,
  rows,
  empty,
  loading,
  filling,
  known,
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
          <Heading level="heading" testID="schedule-month-day-heading">
            {dayLabel(day)}
          </Heading>
          {rows.length > 0 ? (
            <View style={styles.block}>
              {rows.map((e, i) => (
                <WeekRow
                  key={e.id}
                  event={e}
                  last={i === rows.length - 1}
                  slots={slots}
                  rowRef={refFor(e)}
                  testID={rowId(e)}
                  onPress={() => onOpen(e)}
                />
              ))}
            </View>
          ) : null}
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
