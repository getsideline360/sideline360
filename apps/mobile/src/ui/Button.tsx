import type { ComponentRef, ReactNode, Ref } from "react";
import { ActivityIndicator, Platform, Pressable } from "react-native";
import { Text, type TextTone } from "./Text";
import { makeStyles, useTheme } from "./theme";

export type ButtonVariant = "primary" | "secondary" | "danger" | "apple" | "google";

const useStyles = makeStyles((t) => ({
  base: {
    minHeight: t.size.minTapTarget,
    minWidth: t.size.minTapTarget,
    paddingHorizontal: t.space.lg,
    paddingVertical: t.space.sm,
    borderRadius: t.radius.md,
    borderWidth: t.size.hairline,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexDirection: "row" as const,
    gap: t.space.sm,
  },
  large: {
    minHeight: t.size.minTapTarget + t.space.md,
    paddingHorizontal: t.space.xl,
    borderRadius: t.radius.sheet,
  },
  primary: { backgroundColor: t.color.accent, borderColor: t.color.accent },
  secondary: { backgroundColor: t.color.surface, borderColor: t.color.border },
  danger: { backgroundColor: t.color.danger, borderColor: t.color.danger },
  apple: { backgroundColor: t.color.text, borderColor: t.color.text },
  google: { backgroundColor: t.color.surface, borderColor: t.color.border },
  onboarding: {
    minHeight: t.size.minTapTarget + t.space.sm,
    borderRadius: Platform.OS === "android" ? t.radius.sheet : t.radius.md,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
}));

function pressedFill(
  theme: ReturnType<typeof useTheme>,
  variant: ButtonVariant,
): { backgroundColor: string; borderColor: string } | null {
  if (!theme.press) return null;
  if (variant === "primary") {
    return { backgroundColor: theme.press.accent, borderColor: theme.press.accent };
  }
  if (variant === "secondary" || variant === "google") {
    return {
      backgroundColor: theme.press.secondary,
      borderColor: theme.press.secondaryBorder,
    };
  }
  return null;
}

function disabledFill(
  theme: ReturnType<typeof useTheme>,
): { backgroundColor: string; borderColor: string } | null {
  if (!theme.press) return null;
  return { backgroundColor: theme.press.disabled, borderColor: theme.press.disabled };
}

const TONE: Record<ButtonVariant, TextTone> = {
  primary: "onAccent",
  secondary: "default",
  danger: "onDanger",
  apple: "onAccent",
  google: "default",
};

export type ButtonProps = {
  /** Visible text and accessible name. Required. */
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  /** The main button of a flow (037; HANDOFF "Touch targets"): 56 pt tall and fully rounded. */
  large?: boolean;
  /** Spoken name when the visible text is not enough ("Remove Ava Nguyen" on a "Remove" button). Defaults to `label`. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** The underlying pressable, e.g. for `useInitialFocus`. */
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  large = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  leading,
  trailing,
  ref,
}: ButtonProps): ReactNode {
  const styles = useStyles();
  const theme = useTheme();
  const inactive = disabled || loading;
  const spinner =
    variant === "secondary" || variant === "google" ? theme.color.text : theme.color.onAccent;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        (theme.look === "onboarding" || theme.look === "pilot") && styles.onboarding,
        large && styles.large,
        pressed && (pressedFill(theme, variant) ?? styles.pressed),
        disabled && (disabledFill(theme) ?? styles.disabled),
      ]}
    >
      {loading ? <ActivityIndicator color={spinner} /> : leading}
      <Text variant="label" tone={TONE[variant]} importantForAccessibility="no">
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}
