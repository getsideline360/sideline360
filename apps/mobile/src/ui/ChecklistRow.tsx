import type { ComponentRef, Ref } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { makeStyles } from "./theme";

export type ChecklistRowState = "done" | "todo" | "missing" | "locked";

const MAX = 2;

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    padding: t.space.lg,
  },
  line: { borderTopWidth: t.size.hairline, borderTopColor: t.color.statusNeutral },
  locked: { backgroundColor: t.color.statusInfo },
  pressed: { opacity: 0.7 },
  badge: {
    minWidth: t.space.xxl,
    minHeight: t.space.xxl,
    borderRadius: t.radius.full,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  done: { backgroundColor: t.color.accent },
  todo: { borderWidth: t.size.hairline, borderColor: t.color.border },
  missing: {
    backgroundColor: t.color.statusWarning,
    borderWidth: t.size.hairline,
    borderColor: t.color.onStatusWarning,
  },
  closed: { backgroundColor: t.color.statusNeutral },
  words: { flex: 1, gap: t.space.xs },
}));

/** One thing to do on a checklist (120a): its state as a mark (never colour alone), its name and one line. */
export function ChecklistRow({
  title,
  detail,
  state,
  stateWord,
  number,
  first,
  onPress,
  testID,
  ref,
}: {
  title: string;
  /** What is in it, what is missing, or why it is locked. */
  detail: string;
  state: ChecklistRowState;
  /** The state in words, for a screen reader. */
  stateWord: string;
  number: number;
  first: boolean;
  /** A locked row's press should do no more than say why. */
  onPress: () => void;
  testID: string;
  ref?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const styles = useStyles();
  const locked = state === "locked";
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[title, stateWord, detail].filter(Boolean).join(", ")}
      accessibilityState={{ disabled: locked }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !first && styles.line,
        locked && styles.locked,
        pressed && !locked && styles.pressed,
      ]}
    >
      <View style={[styles.badge, styles[locked ? "closed" : state]]} testID={`${testID}-${state}`}>
        {state === "done" ? <Icon name="check" small color="onAccent" /> : null}
        {state === "missing" ? <Icon name="changed" small color="onStatusWarning" /> : null}
        {locked ? <Icon name="lock" small tone="muted" /> : null}
        {state === "todo" ? (
          <Text variant="label" tone="muted" maxFontSizeMultiplier={MAX}>
            {String(number)}
          </Text>
        ) : null}
      </View>
      <View style={styles.words}>
        <Text variant="label" tone={locked ? "muted" : "default"} maxFontSizeMultiplier={MAX}>
          {title}
        </Text>
        <Text
          variant="caption"
          testID={`${testID}-detail`}
          maxFontSizeMultiplier={MAX}
          {...(state === "missing"
            ? { color: "onStatusWarning" as const, strong: true }
            : { tone: "muted" as const })}
        >
          {detail}
        </Text>
      </View>
      {locked ? null : <Icon name="chevron" tone="muted" />}
    </Pressable>
  );
}
