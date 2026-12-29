import { dayLabel, reasonLabel, timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CANCELLED_WORD, cancelledLine } from "@/features/schedules/wording";
import { Icon, makeStyles, Tappable, Text } from "@/ui";
import { ChildMarks } from "./ChildMarks";
import type { FamilyEvent } from "./familyApi";
import { nextUpDay } from "./homeEvents";
import {
  arriveLine,
  cardName,
  changeNotice,
  childNames,
  eventName,
  HOME,
  spokenChange,
  unbroken,
} from "./wording";

/** Card text stops growing at 2x, like row text (the canvas rule): the card grows taller instead. */
const CARD_MAX_FONT_SCALE = 2;

const useStyles = makeStyles((t) => ({
  // The shadow sits outside the card, which clips its gradient and bottom row.
  shadow: {
    borderRadius: t.radius.lg,
    backgroundColor: t.color.emphasis,
    shadowColor: home.color.navy,
    shadowOpacity: home.heroShadow.opacity,
    shadowRadius: home.heroShadow.radius,
    shadowOffset: { width: 0, height: home.heroShadow.offsetY },
    elevation: home.heroShadow.elevation,
  },
  card: {
    backgroundColor: t.color.emphasis,
    borderRadius: t.radius.lg,
    overflow: "hidden" as const,
  },
  changed: { borderWidth: home.size.edge, borderColor: home.color.changedEdge },
  // A cancelled event is not the focal block: the navy fades.
  cancelled: { backgroundColor: home.color.cancelledCard },
  fill: { position: "absolute" as const, top: 0, right: 0, bottom: 0, left: 0 },
  body: { padding: t.space.lg, gap: t.space.xs },
  top: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.sm },
  grow: { flex: 1 },
  big: { marginVertical: -t.space.md },
  line: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.sm },
  bottom: {
    minHeight: t.size.minTapTarget + t.space.xs,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    paddingHorizontal: t.space.lg,
    paddingVertical: t.space.sm,
    borderTopWidth: t.size.hairline,
  },
  place: { backgroundColor: home.color.placeRow, borderTopColor: home.color.placeRowLine },
  following: {
    backgroundColor: home.color.placeRowSolid,
    borderTopColor: home.color.placeRowSolid,
  },
}));

/** "Today, Sat, Sep 11", "Tomorrow, Sun, Sep 12", or "Tue, Sep 14". */
const dayLine = (e: FamilyEvent): string => {
  const day = nextUpDay(e);
  const date = dayLabel(e.date);
  return day === date ? date : `${day}, ${date}`;
};

/** What a screen reader hears: the day, children, state, team, title, and the time, place and arrive time that still hold. */
export function nextUpLabel(e: FamilyEvent): string {
  return [
    `${HOME.nextUp} ${dayLine(e)}`,
    childNames(e),
    e.cancelled ? cancelledLine(e.cancelled) : spokenChange(e),
    cardName(e),
    timeLabel(e.startTime),
    e.cancelled ? null : e.arriveTime ? arriveLine(e.arriveTime) : null,
    e.cancelled ? null : e.location,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");
}

/** The navy gradient behind a card that is on. */
function Gradient() {
  const styles = useStyles();
  return (
    <View
      style={styles.fill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="home-next-navy" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={home.color.navyTop} />
            <Stop offset="0.75" stopColor={home.color.navyBottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#home-next-navy)" />
      </Svg>
    </View>
  );
}

/**
 * Home's one big card (060): the day, child mark, big time, event, "Arrive" and a place row. A new time replaces the big
 * time, with what it was under it; "Cancelled" stands where the time was, and the bottom row is the next event still on.
 * The card is one button (its text is hidden from the reader, which hears `nextUpLabel`); that next event is another.
 * The place row is words only until directions (brief 062): a tap on it opens the event like the rest of the card.
 */
export function NextUpCard({
  event,
  following,
  slots,
  onPress,
  onFollowing,
  ref,
  followingRef,
}: {
  event: FamilyEvent;
  following: FamilyEvent | undefined;
  slots: ReadonlyMap<string, number>;
  onPress: () => void;
  onFollowing: () => void;
  ref?: (node: unknown) => void;
  followingRef?: (node: unknown) => void;
}) {
  const styles = useStyles();
  const cancelled = event.cancelled;
  const change = cancelled ? null : changeNotice(event);
  const hide = {
    importantForAccessibility: "no",
    maxFontSizeMultiplier: CARD_MAX_FONT_SCALE,
  } as const;
  // A big word stays on one line at large text: it shrinks to fit rather than break or be cut.
  const oneLine = { numberOfLines: 1, adjustsFontSizeToFit: true } as const;
  const [clock, meridiem] = timeLabel(event.startTime).split(" ");
  return (
    <View style={[styles.shadow, cancelled !== null && styles.cancelled]}>
      <View style={[styles.card, change && styles.changed, cancelled !== null && styles.cancelled]}>
        {cancelled ? null : <Gradient />}
        <Tappable
          {...(ref ? { ref } : null)}
          label={nextUpLabel(event)}
          onPress={onPress}
          testID="home-next-card"
        >
          <View style={styles.body}>
            <View style={styles.top}>
              <View style={styles.grow}>
                <Text variant="label" color="onEmphasisMuted" {...hide}>
                  {`${HOME.nextUp} · ${dayLine(event)}`}
                </Text>
              </View>
              <ChildMarks event={event} slots={slots} size={home.size.mark} shaped ring />
            </View>
            {cancelled ? (
              <>
                <View style={styles.line}>
                  <Icon name="cancelled" color="onEmphasis" size={home.size.cancelIcon} />
                  <View style={styles.grow}>
                    <Text variant="display" color="onEmphasis" caps {...oneLine} {...hide}>
                      {CANCELLED_WORD}
                    </Text>
                  </View>
                </View>
                <Text variant="label" color="onEmphasis" {...hide}>
                  {`${reasonLabel(cancelled.reason, cancelled.reasonText)} · `}
                  <Text variant="label" color="onEmphasis" struck {...hide}>
                    {unbroken(timeLabel(event.startTime))}
                  </Text>
                </Text>
              </>
            ) : (
              <View style={styles.big}>
                <Text variant="time" color="emphasisTime" {...oneLine} {...hide}>
                  {clock}
                  <Text variant="title" color="onEmphasisMuted" {...hide}>
                    {` ${meridiem}`}
                  </Text>
                </Text>
              </View>
            )}
            {change ? (
              <View style={styles.line}>
                <Icon name="move" color="emphasisWarning" small />
                <View style={styles.grow}>
                  <Text variant="label" color="emphasisWarning" {...hide}>
                    {change.headline}
                    {change.was === null ? null : (
                      <>
                        {" · was "}
                        <Text variant="label" color="emphasisWarning" struck {...hide}>
                          {unbroken(change.was)}
                        </Text>
                      </>
                    )}
                  </Text>
                </View>
              </View>
            ) : null}
            <Text variant="label" color="onEmphasis" {...hide}>
              {cardName(event)}
            </Text>
            {!cancelled && event.arriveTime ? (
              <Text variant="body" strong color="onEmphasis" {...hide}>
                {arriveLine(event.arriveTime)}
              </Text>
            ) : null}
          </View>
          {cancelled ? null : (
            <View style={[styles.bottom, styles.place]}>
              <Icon name="pin" color="onEmphasisMuted" />
              <View style={styles.grow}>
                <Text variant="body" strong color="onEmphasis" {...hide}>
                  {event.location}
                </Text>
              </View>
            </View>
          )}
        </Tappable>
        {following ? (
          <Tappable
            {...(followingRef ? { ref: followingRef } : null)}
            label={[
              `${HOME.next} ${dayLabel(following.date)}`,
              childNames(following),
              spokenChange(following),
              eventName(following),
              timeLabel(following.startTime),
              following.arriveTime ? arriveLine(following.arriveTime) : null,
              following.location,
            ]
              .filter((x): x is string => x !== null)
              .join(", ")}
            onPress={onFollowing}
            testID="home-next-following"
          >
            <View style={[styles.bottom, styles.following]}>
              <Icon name="schedule" color="onEmphasisMuted" />
              <View style={styles.grow}>
                <Text variant="label" color="onEmphasis" {...hide}>
                  {`${HOME.next} ${dayLabel(following.date)}, ${timeLabel(following.startTime)}`}
                </Text>
                <Text variant="caption" color="onEmphasisMuted" {...hide}>
                  {[
                    eventName(following),
                    following.arriveTime ? arriveLine(following.arriveTime) : null,
                  ]
                    .filter((x): x is string => x !== null)
                    .join(" · ")}
                </Text>
              </View>
              {/* The card's marks are the cancelled event's: the next one shows its own. */}
              <ChildMarks event={following} slots={slots} size={home.size.mark} shaped ring />
              <Icon name="chevron" color="onEmphasisMuted" />
            </View>
          </Tappable>
        ) : null}
      </View>
    </View>
  );
}
