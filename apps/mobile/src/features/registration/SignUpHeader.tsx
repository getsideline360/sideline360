import { home } from "@sm/theme";
import { View } from "react-native";
import { IconButton, makeStyles, Tappable, Text } from "@/ui";
import { STEPS } from "./wording";

const MAX = 2;

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    paddingHorizontal: t.space.lg,
    paddingVertical: t.space.sm,
    backgroundColor: home.color.navy,
  },
  // What is at the right drops to its own line when large text leaves the names too little room.
  names: { flexGrow: 1, flexShrink: 1, flexBasis: t.size.avatar * 3 },
  end: { marginLeft: "auto" as const, justifyContent: "center" as const },
  exit: {
    minWidth: t.size.minTapTarget,
    paddingVertical: t.space.sm,
    alignItems: "flex-end" as const,
  },
}));

/** The navy bar of the sign-up (120a): Back on the pages behind a row, whose sign-up this is, and Exit or the count. */
export function SignUpHeader({
  org,
  line,
  busy = false,
  onBack,
  count,
  exit,
}: {
  org: string | null;
  line: string | null;
  busy?: boolean;
  onBack?: () => void;
  count?: string;
  exit?: { label: string; testID: string; onPress: () => void };
}) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      {onBack ? (
        <IconButton
          icon="back"
          tone="onAccent"
          label={STEPS.back}
          onPress={onBack}
          disabled={busy}
          testID="signup-back"
        />
      ) : null}
      <View style={styles.names}>
        {org ? (
          <Text variant="label" color="onEmphasis" testID="signup-org" maxFontSizeMultiplier={MAX}>
            {org}
          </Text>
        ) : null}
        {line ? (
          <Text variant="caption" color="onEmphasisMuted" maxFontSizeMultiplier={MAX}>
            {line}
          </Text>
        ) : null}
      </View>
      {count ? (
        <View style={styles.end}>
          <Text
            variant="caption"
            color="onEmphasis"
            testID="signup-count"
            maxFontSizeMultiplier={MAX}
          >
            {count}
          </Text>
        </View>
      ) : null}
      {exit ? (
        <View style={styles.end}>
          <Tappable label={exit.label} testID={exit.testID} onPress={exit.onPress}>
            <View style={styles.exit}>
              <Text variant="label" color="onEmphasis" maxFontSizeMultiplier={MAX}>
                {exit.label}
              </Text>
            </View>
          </Tappable>
        </View>
      ) : null}
    </View>
  );
}
