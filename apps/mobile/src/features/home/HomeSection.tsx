import { home } from "@sm/theme";
import type { ComponentRef, ReactNode, Ref } from "react";
import { View } from "react-native";
import { Heading, makeStyles, Text } from "@/ui";

/** The white card Home's lists sit in, and the line between its rows. */
export const useHomeCardStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.color.surface,
    borderRadius: home.radius.card,
    borderWidth: t.size.hairline,
    borderColor: home.color.cardLine,
    shadowColor: home.color.shadow,
    shadowOpacity: home.shadow.opacity,
    shadowRadius: home.shadow.radius,
    shadowOffset: { width: 0, height: home.shadow.offsetY },
    elevation: home.shadow.elevation,
  },
  divider: { borderTopWidth: t.size.hairline, borderTopColor: home.color.rowLine },
}));

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.xs },
  head: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    columnGap: t.space.sm,
  },
  title: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    flexShrink: 1,
  },
  shrink: { flexShrink: 1 },
  count: {
    backgroundColor: home.color.count,
    borderRadius: t.radius.full,
    paddingHorizontal: t.space.sm,
  },
}));

/** A Home section: an Anton capitals heading, with a count and a link beside it when given, over its content. */
export function HomeSection({
  title,
  count,
  link,
  children,
  testID,
  headingTestID,
  headingRef,
}: {
  title: string;
  count?: number | undefined;
  link?: ReactNode;
  children: ReactNode;
  testID: string;
  headingTestID?: string;
  headingRef?: Ref<ComponentRef<typeof Heading>>;
}) {
  const styles = useStyles();
  return (
    <View testID={testID} style={styles.section}>
      <View style={styles.head}>
        <View style={styles.title}>
          <View style={styles.shrink}>
            <Heading
              {...(headingRef ? { ref: headingRef } : null)}
              level="heading"
              caps
              accessibilityLabel={count ? `${title}, ${count}` : title}
              testID={headingTestID}
            >
              {title}
            </Heading>
          </View>
          {count ? (
            <View
              style={styles.count}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text variant="caption" strong color="onStatusInfo" maxFontSizeMultiplier={2}>
                {count}
              </Text>
            </View>
          ) : null}
        </View>
        {link}
      </View>
      {children}
    </View>
  );
}
