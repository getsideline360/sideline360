import { home } from "@sm/theme";
import type { ComponentRef, Ref } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import { type Heading, Icon, makeStyles, Tappable, Text, useTheme } from "@/ui";
import { HOME } from "./wording";

const useStyles = makeStyles((t) => ({
  bar: { backgroundColor: home.color.navy },
  row: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "flex-end" as const,
    columnGap: t.space.sm,
    paddingHorizontal: t.space.lg,
    paddingBottom: t.space.sm,
    width: "100%" as const,
    maxWidth: t.layout.maxContentWidth,
    alignSelf: "center" as const,
  },
  emblem: { width: home.size.emblem, height: home.size.emblem, overflow: "hidden" as const },
  logo: { width: home.size.emblem * home.size.logoAspect, height: home.size.emblem },
  title: { flexGrow: 1, flexShrink: 1 },
  controls: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    justifyContent: "flex-end" as const,
    alignItems: "center" as const,
    gap: t.space.xs,
  },
  admin: {
    minHeight: home.size.adminChip,
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.full,
    backgroundColor: t.color.accent,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.xs,
  },
  adminTarget: { minHeight: t.size.minTapTarget, justifyContent: "center" as const },
  target: {
    minWidth: t.size.minTapTarget,
    minHeight: t.size.minTapTarget,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  bell: {
    width: home.size.headerCircle,
    height: home.size.headerCircle,
    borderRadius: t.radius.full,
    backgroundColor: home.color.headerButton,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  avatar: {
    paddingHorizontal: t.space.xs / 2,
    borderRadius: t.radius.full,
    backgroundColor: t.color.surface,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
}));

/** The header's small labels (Admin, the initials) stop growing here; the avatar circle grows with its initials up to it. */
const AVATAR_MAX_FONT_SCALE = 2;

/**
 * Home's navy header (060): the emblem, the heading (today's weekday, until Home receives the club's name), the Admin
 * chip for admins, a bell (spoken "Activity") and the adult's initials (spoken "Account"). Neither shows a count.
 */
export function HomeHeader({
  title,
  titleRef,
  initials,
  onAccount,
  onActivity,
  onAdmin,
  avatarRef,
  bellRef,
  adminRef,
}: {
  title: string;
  titleRef: Ref<ComponentRef<typeof Heading>>;
  initials: string;
  onAccount: () => void;
  onActivity: () => void;
  /** 038: the way into admin mode; undefined for an adult with no admin role. */
  onAdmin?: (() => void) | undefined;
  avatarRef: (node: unknown) => void;
  bellRef: (node: unknown) => void;
  adminRef: (node: unknown) => void;
}) {
  const styles = useStyles();
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  // Big enough for a line of the initials at the current text size.
  const circle = Math.max(
    home.size.headerCircle,
    Math.round(t.type.caption.lineHeight * Math.min(fontScale, AVATAR_MAX_FONT_SCALE)) + t.space.sm,
  );
  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <View
          style={styles.emblem}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Image
            source={require("../../../assets/images/sideline360-logo-white.png")}
            accessible={false}
            resizeMode="contain"
            style={styles.logo}
          />
        </View>
        <View style={styles.title}>
          <Text
            ref={titleRef}
            variant="label"
            color="onEmphasis"
            accessibilityRole="header"
            maxFontSizeMultiplier={AVATAR_MAX_FONT_SCALE}
            testID="home-title"
          >
            {title}
          </Text>
        </View>
        <View style={styles.controls}>
          {onAdmin ? (
            <Tappable ref={adminRef} label={HOME.adminMode} onPress={onAdmin} testID="home-admin">
              <View style={styles.adminTarget}>
                <View style={styles.admin}>
                  <Icon name="admin" color="onAccent" small />
                  <Text
                    variant="label"
                    tone="onAccent"
                    maxFontSizeMultiplier={AVATAR_MAX_FONT_SCALE}
                  >
                    {HOME.admin}
                  </Text>
                </View>
              </View>
            </Tappable>
          ) : null}
          <Tappable ref={bellRef} label={HOME.activity} onPress={onActivity} testID="home-bell">
            <View style={styles.target}>
              <View style={styles.bell}>
                <Icon name="bell" color="onEmphasis" small />
              </View>
            </View>
          </Tappable>
          <Tappable ref={avatarRef} label={HOME.account} onPress={onAccount} testID="home-avatar">
            <View style={styles.target}>
              <View style={[styles.avatar, { width: circle, height: circle }]}>
                <Text
                  variant="caption"
                  strong
                  importantForAccessibility="no"
                  // Two wide letters shrink to the circle rather than break.
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  maxFontSizeMultiplier={AVATAR_MAX_FONT_SCALE}
                >
                  {initials}
                </Text>
              </View>
            </View>
          </Tappable>
        </View>
      </View>
    </View>
  );
}
