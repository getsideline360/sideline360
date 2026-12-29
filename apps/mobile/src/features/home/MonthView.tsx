import { home } from "@sm/theme";
import { useWindowDimensions, View } from "react-native";
import { ChildMark, grownMark, Icon, makeStyles, Tappable, Text, useTheme } from "@/ui";
import { useHomeCardStyles } from "./HomeSection";
import { MonthBar } from "./MonthBar";
import { type DayContents, dayCellLabel, monthCells } from "./month";
import { DAY_MAX_FONT_SCALE, monthFit } from "./monthFit";
import { SCHEDULE_VIEW } from "./wording";

const useStyles = makeStyles((t) => ({
  card: { paddingVertical: t.space.xs },
  week: { flexDirection: "row" as const },
  weekday: { flex: 1, alignItems: "center" as const },
  cell: { flex: 1, minHeight: home.size.day },
  // The face inside a cell: today has an outline, the chosen day a fill (shape, not colour alone: FR-009).
  face: {
    flexGrow: 1,
    minHeight: home.size.day,
    alignItems: "center" as const,
    borderRadius: home.radius.day,
    borderWidth: home.size.dayOutline,
    borderColor: t.color.surface,
    paddingVertical: t.space.xs / 2,
    gap: t.size.hairline,
  },
  wraps: { minHeight: home.size.dayWrapped },
  today: { borderColor: t.color.accent },
  chosen: { backgroundColor: t.color.accent, borderColor: t.color.accent },
  // The number may use the outline's room too: at 2x "20" needs nearly all of a 44-wide day to stay on one line.
  number: { marginHorizontal: -home.size.dayOutline },
  // Marks wrap onto a second line rather than grow wider than the cell (2x text, a narrow phone).
  marks: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: home.size.dayMarkGap,
    minHeight: home.size.dayMark,
  },
  dot: { borderRadius: t.radius.full, backgroundColor: home.color.link },
  dotChosen: { backgroundColor: t.color.onAccent },
}));

/**
 * The Month view's card (I-2; look 148): the month between ‹ and ›, the weekdays (hidden from the screen reader: each cell says its own
 * weekday) and a 7-column grid, Monday first. Days from today on are buttons; days before are grey text. A day with something on shows
 * the marks of the children it is for, or with `dots` (one child) a dot; a day whose events are all cancelled, a struck number and an icon.
 */
export function MonthView({
  month,
  heading,
  today,
  day,
  contents,
  dots,
  onDay,
  onPrevious,
  onNext,
}: {
  month: string;
  heading: string;
  today: string;
  day: string | null;
  contents: ReadonlyMap<string, DayContents>;
  dots: boolean;
  onDay: (day: string) => void;
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const t = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const fit = monthFit({
    room: Math.min(width, t.layout.maxContentWidth) - 2 * t.space.lg,
    pagePadding: t.space.lg,
    border: t.size.hairline,
    minDay: t.size.minTapTarget,
    fontScale,
  });
  const cells = monthCells(month);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const week = cells.slice(i, i + 7);
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return (
    <View
      style={[
        card.card,
        styles.card,
        { marginHorizontal: -fit.bleed, paddingHorizontal: fit.inset },
      ]}
      testID="schedule-month"
    >
      <MonthBar heading={heading} onPrevious={onPrevious} onNext={onNext} />
      <View
        style={styles.week}
        testID="schedule-month-weekdays"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {SCHEDULE_VIEW.weekdays.map((w) => (
          <View key={w} style={styles.weekday}>
            <Text variant="caption" tone="muted" maxFontSizeMultiplier={DAY_MAX_FONT_SCALE}>
              {fit.letters ? w.slice(0, 1) : w}
            </Text>
          </View>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week.find((d) => d !== null) ?? ""} style={styles.week}>
          {week.map((iso, i) =>
            iso === null ? (
              <View key={`blank${String(i)}`} style={styles.cell} />
            ) : (
              <DayCell
                key={iso}
                iso={iso}
                today={today}
                chosen={iso === day}
                contents={contents.get(iso) ?? null}
                dots={dots}
                wraps={fit.wraps && !dots}
                tight={fit.letters}
                onPress={() => onDay(iso)}
              />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function DayCell({
  iso,
  today,
  chosen,
  contents,
  dots,
  wraps,
  tight,
  onPress,
}: {
  iso: string;
  today: string;
  chosen: boolean;
  contents: DayContents | null;
  dots: boolean;
  wraps: boolean;
  tight: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const past = iso < today;
  const cancelled = contents?.allCancelled === true;
  const label = dayCellLabel(iso, today, contents);
  const textProps = {
    maxFontSizeMultiplier: DAY_MAX_FONT_SCALE,
    importantForAccessibility: "no",
  } as const;
  const face = (
    <View
      style={[
        styles.face,
        wraps && styles.wraps,
        iso === today && styles.today,
        chosen && styles.chosen,
      ]}
    >
      <View style={styles.number}>
        <Text
          variant="body"
          // Bold numbers run into each other where the text is large and the day narrow.
          strong={!past && !tight}
          struck={cancelled}
          // `border` is the Home look's grey for a past day (HOME_PAIRS checks it as text).
          color={chosen ? "onAccent" : past ? "border" : cancelled ? "textMuted" : "text"}
          {...textProps}
        >
          {Number(iso.slice(8, 10))}
        </Text>
      </View>
      {contents ? (
        <View
          testID={`schedule-month-marks-${iso}`}
          style={styles.marks}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {cancelled ? (
            <Icon
              name="cancelled"
              color={chosen ? "onAccent" : "onStatusDanger"}
              size={grownMark(home.size.dayMark, fontScale)}
              testID={`schedule-month-cancelled-${iso}`}
            />
          ) : dots ? (
            <Dot chosen={chosen} testID={`schedule-month-dot-${iso}`} />
          ) : (
            contents.marks.map((c) => (
              <ChildMark
                key={c.id}
                name={c.name}
                colorSlot={c.slot}
                size={home.size.dayMark}
                shaped
                grows
                ring={chosen}
              />
            ))
          )}
          {!dots && contents.more > 0 ? (
            <Text variant="caption" strong color={chosen ? "onAccent" : "text"} {...textProps}>
              {`+${contents.more}`}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
  if (past)
    return (
      <View
        style={styles.cell}
        testID={`schedule-month-day-${iso}`}
        accessible
        accessibilityLabel={label}
      >
        {face}
      </View>
    );
  return (
    <View style={styles.cell}>
      <Tappable
        label={label}
        selected={chosen}
        onPress={onPress}
        testID={`schedule-month-day-${iso}`}
      >
        {face}
      </Tappable>
    </View>
  );
}

/** A day with something on, when there is one child: nobody to tell apart. */
function Dot({ chosen, testID }: { chosen: boolean; testID: string }) {
  const styles = useStyles();
  const size = grownMark(home.size.dayDot, useWindowDimensions().fontScale);
  return (
    <View
      testID={testID}
      style={[styles.dot, chosen && styles.dotChosen, { width: size, height: size }]}
    />
  );
}
