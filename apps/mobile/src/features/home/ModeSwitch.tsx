import { home } from "@sm/theme";
import { View } from "react-native";
import { makeStyles, Tappable, Text } from "@/ui";
import type { ScheduleMode } from "./useScheduleView";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  track: {
    flexDirection: "row" as const,
    padding: home.size.switchInset,
    borderRadius: home.radius.switch,
    backgroundColor: home.color.switchTrack,
  },
  half: {
    minHeight: t.size.minTapTarget,
    minWidth: home.size.switchHalf,
    paddingHorizontal: t.space.md,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderRadius: home.radius.switchHalf,
  },
  on: {
    backgroundColor: t.color.surface,
    shadowColor: home.color.shadow,
    shadowOpacity: home.shadow.opacity,
    shadowRadius: home.shadow.radius,
    shadowOffset: { width: 0, height: home.shadow.offsetY },
    elevation: home.shadow.elevation,
  },
}));

const MODES: readonly ScheduleMode[] = ["list", "month"];

/** Schedule's List / Month switch: the one shown is raised, and spoken "selected". */
export function ModeSwitch({
  mode,
  onMode,
}: {
  mode: ScheduleMode;
  onMode: (mode: ScheduleMode) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.track}>
      {MODES.map((m) => (
        <Tappable
          key={m}
          label={SCHEDULE_VIEW[m]}
          selected={m === mode}
          onPress={() => onMode(m)}
          testID={`schedule-mode-${m}`}
        >
          <View style={[styles.half, m === mode && styles.on]}>
            <Text
              variant="label"
              tone={m === mode ? "default" : "muted"}
              importantForAccessibility="no"
              maxFontSizeMultiplier={2}
            >
              {SCHEDULE_VIEW[m]}
            </Text>
          </View>
        </Tappable>
      ))}
    </View>
  );
}
