import { chatTagLabel } from "@sm/domain";
import { View } from "react-native";
import { makeStyles, Text } from "@/ui";

type Sender = Parameters<typeof chatTagLabel>[0];

/** The tint a sender's tag takes (118a): it follows where they stand, never the label's words. A parent has none. */
export const tagTint = (place: Sender["place"]): "blue" | "teal" | null =>
  place === "team_staff" ? "blue" : place === "org_moderator" ? "teal" : null;

const useStyles = makeStyles((t) => ({
  tag: {
    flexShrink: 1,
    paddingHorizontal: t.space.xs,
    borderRadius: t.space.xs,
  },
  blue: { backgroundColor: t.color.tagCoach },
  teal: { backgroundColor: t.color.tagAdmin },
}));

/** "Head coach" in blue, "Admin" in teal, "Parent" in plain grey. */
export function RoleTag({ sender, testID }: { sender: Sender; testID?: string }) {
  const styles = useStyles();
  const tint = tagTint(sender.place);
  // No word, no tag: an empty tint would be a coloured dot beside the name.
  if (chatTagLabel(sender) === "") return null;
  if (tint === null)
    return (
      <Text variant="caption" tone="muted" testID={testID}>
        {chatTagLabel(sender)}
      </Text>
    );
  return (
    <View style={[styles.tag, styles[tint]]}>
      <Text
        variant="caption"
        strong
        color={tint === "blue" ? "onTagCoach" : "onTagAdmin"}
        testID={testID}
      >
        {chatTagLabel(sender)}
      </Text>
    </View>
  );
}
