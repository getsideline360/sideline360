import { home } from "@sm/theme";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { Icon, type IconName, makeStyles, Tappable, Text, TRAILING_BELOW_FONT_SCALE } from "@/ui";
import { ROW_MAX_FONT_SCALE } from "@/ui/Row";
import { MaxFontScaleContext } from "@/ui/Text";

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    minHeight: t.size.minTapTarget,
    padding: t.space.md,
    gap: t.space.md,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: home.size.rowText, gap: t.space.xs },
  // Large text: the text takes what is left beside the mark, and the button goes under it.
  large: { flexBasis: 0 },
  status: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.xs },
  shrink: { flexShrink: 1 },
  tile: {
    width: home.size.dateTile,
    height: home.size.dateTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
}));

/** The square icon that leads a row. */
export function IconTile({ name }: { name: IconName }) {
  const styles = useStyles();
  return (
    <View style={styles.tile}>
      <Icon name={name} color="onStatusInfo" />
    </View>
  );
}

/** A status: an icon and words, never colour alone. */
export function StatusLine({
  icon,
  text,
  warning = false,
}: {
  icon: IconName;
  text: string;
  warning?: boolean;
}) {
  const styles = useStyles();
  const color = warning ? "onStatusWarning" : "textMuted";
  return (
    <View style={styles.status}>
      <Icon name={icon} color={color} small />
      <View style={styles.shrink}>
        <Text variant="caption" strong={warning} color={color}>
          {text}
        </Text>
      </View>
    </View>
  );
}

/**
 * One line of a white card: a mark or icon, the words, then a button (`trailing`) or, when the whole row opens something
 * (`onPress`, with the spoken `label`), a chevron.
 */
export function FamilyRow({
  lead,
  children,
  trailing,
  onPress,
  label,
  testID,
  rowRef,
}: {
  lead: ReactNode;
  children: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  label?: string;
  testID?: string;
  rowRef?: (node: unknown) => void;
}) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const large = fontScale >= TRAILING_BELOW_FONT_SCALE;
  const body = (
    <View style={styles.row}>
      {lead}
      <View style={[styles.text, large && styles.large]}>
        {children}
        {large ? trailing : null}
      </View>
      {large ? null : trailing}
      {onPress ? <Icon name="chevron" tone="muted" small /> : null}
    </View>
  );
  return (
    <MaxFontScaleContext.Provider value={ROW_MAX_FONT_SCALE}>
      {onPress ? (
        <Tappable
          label={label ?? ""}
          onPress={onPress}
          {...(testID ? { testID } : null)}
          {...(rowRef ? { ref: rowRef } : null)}
        >
          {body}
        </Tappable>
      ) : (
        body
      )}
    </MaxFontScaleContext.Provider>
  );
}
