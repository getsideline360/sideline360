import type { ChildSummary } from "@sm/contracts";
import { home } from "@sm/theme";
import { View } from "react-native";
import { chipNames } from "@/features/home/chipNames";
import { ChildMark, makeStyles, Tappable, Text } from "@/ui";

const useStyles = makeStyles((t) => ({
  // Wraps onto more lines (many children, large text): no horizontal scroll, so every child stays in reading order.
  row: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: t.space.sm },
  button: {
    minHeight: t.size.minTapTarget,
    minWidth: t.size.minTapTarget,
    paddingHorizontal: home.size.keyPadding,
    paddingVertical: t.space.xs,
    borderRadius: t.radius.md,
    borderWidth: home.size.keyBorder,
    borderColor: t.color.border,
    backgroundColor: t.color.surface,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
  },
  chosen: { backgroundColor: t.color.chosen, borderColor: t.color.accent },
  name: { flexShrink: 1 },
}));

/**
 * The child switcher (018 FR-002, US1 AS-1/2; 119b): one button per child in the Family list's order (display name, or "First Last"
 * when two share one: 017's `chipNames`), each with the child's mark, the current one filled and spoken "selected". Shown only with
 * two or more children; the sheet swaps the child in place.
 */
export function ChildSwitcher({
  kids,
  current,
  onSwitch,
}: {
  kids: readonly ChildSummary[];
  current: string;
  onSwitch: (childId: string) => void;
}) {
  const styles = useStyles();
  if (kids.length < 2) return null;
  const names = chipNames(kids);
  return (
    <View style={styles.row} testID="child-switcher">
      {kids.map((k) => {
        const name = names.get(k.id) ?? k.firstName;
        const chosen = k.id === current;
        return (
          <Tappable
            key={k.id}
            label={name}
            selected={chosen}
            onPress={() => {
              if (!chosen) onSwitch(k.id);
            }}
            testID={`child-switch-${k.id}`}
          >
            <View style={[styles.button, chosen && styles.chosen]}>
              <ChildMark
                name={name}
                colorSlot={k.colorSlot}
                size={home.size.keyMark}
                shaped
                grows
              />
              <View style={styles.name}>
                <Text variant="label" importantForAccessibility="no">
                  {name}
                </Text>
              </View>
            </View>
          </Tappable>
        );
      })}
    </View>
  );
}
