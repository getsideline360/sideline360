import { View } from "react-native";
import { Heading, IconButton, makeStyles } from "@/ui";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.sm },
  title: { flex: 1 },
}));

/** The shown month's name over the grid, with ‹ and ›; one that is not given is disabled. */
export function MonthBar({
  heading,
  onPrevious,
  onNext,
}: {
  heading: string;
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.title}>
        <Heading level="title" testID="schedule-month-title">
          {heading}
        </Heading>
      </View>
      <IconButton
        icon="back"
        label={SCHEDULE_VIEW.previousMonth}
        onPress={() => onPrevious?.()}
        disabled={!onPrevious}
        testID="schedule-month-prev"
      />
      <IconButton
        icon="chevron"
        label={SCHEDULE_VIEW.nextMonth}
        onPress={() => onNext?.()}
        disabled={!onNext}
        testID="schedule-month-next"
      />
    </View>
  );
}
