import { chatTagLabel } from "@sm/domain";
import { View } from "react-native";
import { makeStyles, Text } from "@/ui";

type Sender = Parameters<typeof chatTagLabel>[0];

/**
 * The tint a sender's tag takes (118a, 158): it follows where they stand and whether they coach, never the label's words.
 * A parent has none.
 */
export const tagTint = ({
  place,
  coach,
}: {
  place: Sender["place"];
  coach: boolean;
}): "blue" | "violet" | "teal" | null => {
  if (place === "team_staff") return coach === false ? "violet" : "blue";
  return place === "org_moderator" ? "teal" : null;
};

const TEXT = { blue: "onTagCoach", violet: "onTagTeamMom", teal: "onTagAdmin" } as const;

const useStyles = makeStyles((t) => ({
  tag: {
    flexShrink: 1,
    paddingHorizontal: t.space.xs,
    borderRadius: t.space.xs,
  },
  blue: { backgroundColor: t.color.tagCoach },
  violet: { backgroundColor: t.color.tagTeamMom },
  teal: { backgroundColor: t.color.tagAdmin },
}));

/** "Head coach" in blue, "Team Mom" in violet, "Admin" in teal, "Parent" in plain grey. */
export function RoleTag({
  sender,
  testID,
}: {
  sender: Sender & { coach: boolean };
  testID?: string;
}) {
  const styles = useStyles();
  const tint = tagTint(sender);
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
      <Text variant="caption" strong color={TEXT[tint]} testID={testID}>
        {chatTagLabel(sender)}
      </Text>
    </View>
  );
}
