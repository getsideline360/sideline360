import { View } from "react-native";
import { Heading, Icon, type IconName, makeStyles, Tappable } from "@/ui";
import { DAY_MAX_FONT_SCALE } from "./monthFit";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "center" as const },
  title: { flex: 1 },
  arrow: {
    width: t.size.minTapTarget,
    height: t.size.minTapTarget,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
}));

/** The shown month's name at the top of its card, between ‹ and ›; one that is not given is disabled. */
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
  const arrow = (icon: IconName, label: string, testID: string, onPress?: () => void) => (
    <Tappable label={label} onPress={onPress} disabled={!onPress} testID={testID}>
      <View style={styles.arrow}>
        <Icon name={icon} color="onStatusInfo" />
      </View>
    </Tappable>
  );
  return (
    <View style={styles.row}>
      {arrow("back", SCHEDULE_VIEW.previousMonth, "schedule-month-prev", onPrevious)}
      <View style={styles.title}>
        <Heading
          level="heading"
          caps
          align="center"
          maxFontSizeMultiplier={DAY_MAX_FONT_SCALE}
          testID="schedule-month-title"
        >
          {heading}
        </Heading>
      </View>
      {arrow("chevron", SCHEDULE_VIEW.nextMonth, "schedule-month-next", onNext)}
    </View>
  );
}
