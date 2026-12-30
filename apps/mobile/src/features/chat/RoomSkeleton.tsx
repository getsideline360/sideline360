import { useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";
import { makeStyles } from "@/ui";

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.md },
  message: { gap: t.space.xs },
  card: {
    gap: t.space.sm,
    padding: t.space.md,
    borderRadius: t.radius.lg,
    borderWidth: t.size.hairline,
    borderColor: t.color.placeholder,
    backgroundColor: t.color.surface,
  },
  bar: { height: t.space.md, borderRadius: t.radius.sm, backgroundColor: t.color.placeholder },
  short: { width: "38%" as const },
}));

/**
 * The room's `Placeholder` (034; 118a A7): grey shapes where messages will land, a short name bar over a white card. Still, with one
 * "Loading" label for screen readers, as the shared one.
 */
export function RoomSkeleton() {
  const styles = useStyles();
  // iOS does not honour live regions: say it once when the shapes appear.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility("Loading");
  }, []);
  return (
    <View
      testID="placeholder"
      accessible
      accessibilityLabel="Loading"
      accessibilityLiveRegion="polite"
      style={styles.wrap}
    >
      {[0, 1, 2].map((i) => (
        <View key={i} accessible={false} importantForAccessibility="no" style={styles.message}>
          <View style={[styles.bar, styles.short]} />
          <View style={styles.card}>
            <View style={styles.bar} />
            <View style={[styles.bar, styles.short]} />
          </View>
        </View>
      ))}
    </View>
  );
}
