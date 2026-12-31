import { timeLabel } from "@sm/domain";
import { View } from "react-native";
import { isNetworkError } from "@/api/client";
import { Icon, makeStyles, Text } from "@/ui";
import { WHO } from "./wording";

const useStyles = makeStyles((t) => ({
  line: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.sm },
  words: { flex: 1 },
}));

const two = (n: number) => String(n).padStart(2, "0");

/** A refresh failed: the last answers stay, with the time they were read. */
export function WhoStale({ error, at, testID }: { error: unknown; at: number; testID: string }) {
  const styles = useStyles();
  const read = new Date(at);
  const time = timeLabel(`${two(read.getHours())}:${two(read.getMinutes())}`);
  return (
    <View
      style={styles.line}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      <Icon name="alert" tone="muted" small />
      <View style={styles.words}>
        <Text variant="caption" tone="muted">
          {isNetworkError(error) ? WHO.staleOffline(time) : WHO.staleFailed(time)}
        </Text>
      </View>
    </View>
  );
}
