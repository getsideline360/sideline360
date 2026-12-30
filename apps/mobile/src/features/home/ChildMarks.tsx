import { View } from "react-native";
import { ChildMark, makeStyles } from "@/ui";
import type { FamilyEvent } from "./familyApi";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
}));

/**
 * The marks of the children on an event, a shape per child (060), in the order the server sends them. `slots` is child id -> colour
 * slot from the Kids list; a child it has not read yet gets no mark (the names are always spoken by the row's own label).
 */
export function ChildMarks({
  event,
  slots,
  size,
  grows = false,
  ring = false,
}: {
  event: FamilyEvent;
  slots: ReadonlyMap<string, number>;
  size: number;
  /** Marks that grow with the text size (145). */
  grows?: boolean;
  /** For dark grounds. */
  ring?: boolean;
}) {
  const styles = useStyles();
  const known = event.children.filter((c) => slots.has(c.id));
  return (
    <View style={styles.row} accessible={false} importantForAccessibility="no-hide-descendants">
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
}
