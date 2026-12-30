import type { ActivityItem } from "@sm/contracts";
import { activityText } from "@sm/domain";
import { View } from "react-native";
import { formatWhen } from "@/features/common/format";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { makeStyles, Text } from "@/ui";

const useStyles = makeStyles((t) => ({ row: { padding: t.space.md, gap: t.space.xs } }));

/**
 * The child's audit entries in plain language (FR-027), as rendered by `@sm/domain`'s `activityText`:
 * who, what and when, as the rows of one white card (119c). Date-of-birth values never reach the screen (the service
 * sends a flag only).
 */
export function ActivityList({
  items,
  childName,
}: {
  items: readonly ActivityItem[];
  childName: string;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  if (items.length === 0) return null;
  return (
    <View style={card.card}>
      {items.map((item, index) => {
        const what = activityText(item, { childName });
        const when = formatWhen(item.at);
        return (
          <View
            key={item.id}
            accessible
            accessibilityLabel={`${what}, ${when}`}
            testID={`activity-item-${item.id}`}
            style={[styles.row, index > 0 && card.divider]}
          >
            <Text maxFontSizeMultiplier={2}>{what}</Text>
            <Text variant="caption" tone="muted" maxFontSizeMultiplier={2}>
              {when}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
