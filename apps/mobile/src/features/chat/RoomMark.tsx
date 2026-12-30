import { View } from "react-native";
import { ChildMark, Icon, makeStyles, useTheme } from "@/ui";
import type { TeamKid } from "./useTeamKids";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "center" as const },
  groupCard: { backgroundColor: t.color.statusInfo },
  group: {
    borderRadius: t.radius.full,
    backgroundColor: t.color.statusNeutral,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
}));

/** What stands for a room (035): the marks of the adult's children on the team, overlapping, else a group icon. Decoration: the row or header says the names. */
export function RoomMark({
  kids,
  size,
  shaped = false,
  card = false,
}: {
  kids: readonly TeamKid[];
  size: number;
  /** A shape per child, as in the new look (118a). */
  shaped?: boolean;
  /** On the Chat list's card (118b): the shapes barely overlap, so no letter is hidden, and the group icon is pale blue. */
  card?: boolean;
}) {
  const styles = useStyles();
  const t = useTheme();
  const overlap = card ? t.space.xs : Math.round(size / 3);
  return (
    <View
      style={styles.row}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {kids.length === 0 ? (
        <View style={[styles.group, card && styles.groupCard, { width: size, height: size }]}>
          <Icon name="family" {...(card ? { color: "onStatusInfo" as const } : null)} />
        </View>
      ) : (
        kids.map((k, i) => (
          <View key={k.id} style={{ marginLeft: i === 0 ? 0 : -overlap }}>
            <ChildMark name={k.name} colorSlot={k.colorSlot} size={size} shaped={shaped} />
          </View>
        ))
      )}
    </View>
  );
}
