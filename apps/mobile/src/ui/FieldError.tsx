import { View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { makeStyles, useTheme } from "./theme";

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.xs },
  text: { flex: 1 },
}));

/**
 * The mistake under a field, announced when it appears (role alert, polite live region). In the new look (119a) it
 * carries an icon and is bold, so red is not its only cue; the old look keeps the plain red line.
 */
export function FieldError({ message, testID }: { message: string; testID?: string | undefined }) {
  const styles = useStyles();
  const theme = useTheme();
  const text = (
    <Text
      variant="caption"
      tone="danger"
      strong={theme.look === "home"}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {message}
    </Text>
  );
  if (theme.look !== "home") return text;
  return (
    <View style={styles.row}>
      <Icon name="alert" small tone="danger" />
      <View style={styles.text}>{text}</View>
    </View>
  );
}
