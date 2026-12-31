import { home } from "@sm/theme";
import { type ComponentRef, type ReactNode, useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { Heading, Icon, makeStyles, Sheet, Text } from "@/ui";
import { type Answers, GROUPS, type Group, type Name, sheetGroups } from "./whoGroups";
import { WHO } from "./wording";

/** From this text size the names go one to a line. */
const ONE_COLUMN_FROM_FONT_SCALE = 1.3;

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: home.color.surface,
    borderWidth: t.size.hairline,
    borderColor: home.color.cardLine,
    borderRadius: home.radius.card,
    overflow: "hidden" as const,
  },
  band: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    columnGap: t.space.sm,
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.xs,
  },
  going: { backgroundColor: home.color.chosen },
  "not-going": { backgroundColor: home.color.notGoing },
  "no-answer": {
    backgroundColor: home.color.background,
    borderTopWidth: t.size.hairline,
    borderBottomWidth: t.size.hairline,
    borderColor: home.color.barLine,
  },
  names: {
    flexDirection: "row" as const,
    gap: t.space.md,
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
  },
  column: { flex: 1 },
  name: { paddingVertical: t.space.xs },
}));

const INK = { going: "onChosen", "not-going": "text", "no-answer": "onLocked" } as const;

/** The names behind the three numbers (156). The app's own sheet: X, a tap outside or a drag down closes it. */
export function WhoIsComingSheet({
  answers,
  eventName,
  first,
  stale,
  onClose,
}: {
  answers: Answers;
  eventName: string;
  /** The tapped number's group goes on top; `null` from "See names". */
  first: Group | null;
  stale: ReactNode;
  onClose: () => void;
}) {
  const styles = useStyles();
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(titleRef);
  return (
    <Sheet testID="whos-coming-sheet" tone="page" onClose={onClose}>
      <View>
        <Heading ref={titleRef} level="title" caps testID="whos-coming-sheet-title">
          {WHO.title}
        </Heading>
        <Text variant="caption" tone="muted" testID="whos-coming-sheet-event">
          {WHO.eventLine(eventName, answers.roster)}
        </Text>
      </View>
      {stale}
      <View style={styles.card}>
        {sheetGroups(answers, first).map((group) => (
          <Names
            key={group}
            group={group}
            count={GROUPS[group].count(answers)}
            names={(answers.names ?? []).filter((n) => n.going === GROUPS[group].going)}
          />
        ))}
      </View>
    </Sheet>
  );
}

function Names({ group, count, names }: { group: Group; count: number; names: Name[] }) {
  const styles = useStyles();
  const one = useWindowDimensions().fontScale >= ONE_COLUMN_FROM_FONT_SCALE;
  const { label, icon } = GROUPS[group];
  const color = INK[group];
  // Two columns read down then across, so the last-name order holds (and a screen reader follows it).
  const half = one ? names.length : Math.ceil(names.length / 2);
  const columns = [names.slice(0, half), names.slice(half)].filter((c) => c.length > 0);
  return (
    <View testID={`whos-coming-group-${group}`}>
      <View
        style={[styles.band, styles[group]]}
        accessible
        accessibilityRole="header"
        accessibilityLabel={WHO.count(count, label)}
      >
        <Icon name={icon} color={color} small />
        <Text variant="heading" color={color}>
          {String(count)}
        </Text>
        <Text variant="label" color={color}>
          {label}
        </Text>
      </View>
      <View style={styles.names}>
        {columns.map((column, c) => (
          <View key={c === 0 ? "left" : "right"} style={styles.column}>
            {column.map((n, i) => (
              // The read sends no ids (only names); the list is replaced whole on each read.
              // biome-ignore lint/suspicious/noArrayIndexKey: two children can share a name.
              <View key={`${n.lastName}-${n.firstName}-${i}`} style={styles.name}>
                <Text testID={`whos-coming-name-${group}`}>{`${n.firstName} ${n.lastName}`}</Text>
              </View>
            ))}
          </View>
        ))}
        {/* One name keeps to its half. */}
        {!one && columns.length === 1 ? <View style={styles.column} /> : null}
      </View>
    </View>
  );
}
