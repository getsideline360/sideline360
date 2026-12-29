import { View } from "react-native";
import { ChildMark, makeStyles } from "@/ui";
import type { FamilyEvent } from "./familyApi";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "center" as const },
  shaped: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  ring: { borderRadius: t.radius.full, borderWidth: t.size.hairline * 2 },
}));

/**
 * The marks of the children on an event, overlapping, in the order the server sends them. `slots` is child id -> colour slot from
 * the Kids list; a child it has not read yet gets no mark (the names are always spoken by the row's own label).
 */
export function ChildMarks({
  event,
  slots,
  size,
  ringColor,
  shaped = false,
  grows = false,
  ring = false,
}: {
  event: FamilyEvent;
  slots: ReadonlyMap<string, number>;
  size: number;
  /** Unused when `shaped`. */
  ringColor?: string;
  /** Home's marks (060): a shape per child, drawn without the overlap ring. */
  shaped?: boolean;
  /** Shaped marks that grow with the text size (145). */
  grows?: boolean;
  ring?: boolean;
}) {
  const styles = useStyles();
  const known = event.children.filter((c) => slots.has(c.id));
  if (shaped)
    return (
      <View
        style={styles.shaped}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        {known.map((c) => (
          <ChildMark
            key={c.id}
            name={c.name}
            colorSlot={slots.get(c.id) ?? 0}
            size={size}
            shaped
            grows={grows}
            ring={ring}
          />
        ))}
      </View>
    );
  return (
    <View style={styles.row} accessible={false} importantForAccessibility="no-hide-descendants">
      {known.map((c, i) => (
        <View
          key={c.id}
          style={[
            styles.ring,
            { borderColor: ringColor, marginLeft: i === 0 ? 0 : -Math.round(size / 4) },
          ]}
        >
          <ChildMark name={c.name} colorSlot={slots.get(c.id) ?? 0} size={size} />
        </View>
      ))}
    </View>
  );
}
