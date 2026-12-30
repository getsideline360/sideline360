import { dayLabel, listAnd, timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { type ComponentRef, type Ref, useEffect, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { focusNode } from "@/a11y/focus";
import { ChildMark, Icon, makeStyles, Tappable, Text } from "@/ui";
import { AnswerSheet } from "./AnswerSheet";
import type { FamilyEvent } from "./familyApi";
import { type AnswerEvent, useAnswer } from "./useAnswer";
import { ANSWER, cardName } from "./wording";

/** The bar stops growing here, as the row above it does. */
export const ANSWER_MAX_FONT_SCALE = 2;
/** From this text size the two halves sit one above the other. */
export const ANSWER_STACK_FROM_FONT_SCALE = 1.5;
/** The longest a timer can wait. */
const MAX_WAIT = 2 ** 31 - 1;

type Child = FamilyEvent["children"][number];

const useStyles = makeStyles((t) => ({
  bar: { flexDirection: "row" as const },
  barStacked: { flexDirection: "column" as const },
  segments: {
    flexDirection: "row" as const,
    borderRadius: t.radius.md,
    borderWidth: t.size.hairline,
    borderColor: home.color.segmentLine,
    backgroundColor: t.color.surface,
  },
  half: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: t.space.xs,
    paddingVertical: t.space.xs,
    paddingHorizontal: t.space.sm,
  },
  across: { flex: 1 },
  cell: { justifyContent: "center" as const },
  barHalf: { borderTopWidth: t.size.hairline, borderTopColor: home.color.barLine },
  barSecond: { borderLeftWidth: t.size.hairline, borderLeftColor: home.color.barLine },
  // The card's own corners, so a filled half stays inside them.
  cornerLeft: { borderBottomLeftRadius: home.radius.card - t.size.hairline },
  cornerRight: { borderBottomRightRadius: home.radius.card - t.size.hairline },
  segment: { borderRadius: t.radius.md, borderWidth: home.size.edge, borderColor: t.color.surface },
  going: { backgroundColor: t.color.chosen },
  goingEdge: { borderColor: t.color.accent },
  notGoing: { backgroundColor: home.color.notGoing },
  notGoingEdge: { borderColor: home.color.notGoingEdge },
  locked: { backgroundColor: home.color.locked },
  lockedOther: { backgroundColor: home.color.lockedOther },
  shared: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    columnGap: t.space.sm,
    paddingHorizontal: t.space.md,
  },
  link: { minHeight: t.size.minTapTarget, justifyContent: "center" as const },
  linkBox: { flexShrink: 1 },
  failed: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.xs,
    paddingHorizontal: t.space.md,
    paddingBottom: t.space.sm,
  },
  shrink: { flexShrink: 1 },
}));

/** "Sat, Sep 11, 9:00 AM": when, as the bar and the sheet say it. */
export const answerWhen = (e: AnswerEvent): string =>
  `${dayLabel(e.date)}, ${timeLabel(e.startTime)}`;

export const answerName = (e: AnswerEvent): string => ("name" in e ? e.name : cardName(e));

/** True from the event's start on; the screen need not be read again for the bar to lock. */
function useStarted(startsAt: string): boolean {
  const at = Date.parse(startsAt);
  const [waits, setWaits] = useState(0);
  const started = at <= Date.now();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `waits` sets the next timer after a capped one.
  useEffect(() => {
    if (started) return;
    const id = setTimeout(() => setWaits((n) => n + 1), Math.min(at - Date.now(), MAX_WAIT));
    return () => clearTimeout(id);
  }, [at, started, waits]);
  return started;
}

/**
 * For a screen that keeps the "Answer separately" sheet itself (157: a chat room, where the bar moves to a newer
 * message): the bar asks for it, and says how to put focus back on the bar once it closes.
 */
export type SheetHost = {
  open: (eventId: string) => void;
  register: (eventId: string, restoreFocus: () => void) => () => void;
};

/** The sheet for one event, saving as the bar does. */
export function EventAnswerSheet({
  event,
  slots,
  onClose,
}: {
  event: AnswerEvent;
  slots: ReadonlyMap<string, number>;
  onClose: () => void;
}) {
  const { answer, failed } = useAnswer(event.id, event.startsAt);
  const locked = useStarted(event.startsAt);
  return (
    <AnswerSheet
      event={event}
      slots={slots}
      locked={locked}
      failed={failed && !locked}
      onAnswer={(childId, going) => answer([{ childId, going }])}
      onClose={onClose}
    />
  );
}

/** The line that says a save didn't happen. */
export function NotSaved({ testID }: { testID: string }) {
  const styles = useStyles();
  return (
    <View style={styles.failed} testID={testID}>
      <Icon name="info" color="onStatusDanger" small />
      <View style={styles.shrink}>
        <Text
          variant="caption"
          strong
          color="onStatusDanger"
          maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}
        >
          {ANSWER.notSaved}
        </Text>
      </View>
    </View>
  );
}

type HalfProps = {
  going: boolean;
  chosen: boolean;
  /** Nobody is answered: both halves show their tick or cross. */
  open: boolean;
  locked: boolean;
  /** The children whose answer this half is, shown when they don't all agree. */
  marks: readonly Child[];
  slots: ReadonlyMap<string, number>;
  label: string;
  hint?: string | undefined;
  onPress: () => void;
  testID: string;
  halfRef?: Ref<ComponentRef<typeof Tappable>> | undefined;
};

/**
 * "Going" and "Not going" side by side (or stacked at large text): the card's bar, or in the sheet (`segmented`) an
 * outlined pair for one child. The chosen half fills and takes a tick or a cross.
 */
export function AnswerHalves({
  segmented = false,
  halves,
}: {
  segmented?: boolean;
  halves: readonly [HalfProps, HalfProps];
}) {
  const styles = useStyles();
  const stacked = useWindowDimensions().fontScale >= ANSWER_STACK_FROM_FONT_SCALE;
  return (
    <View style={[segmented ? styles.segments : styles.bar, stacked && styles.barStacked]}>
      {halves.map((h, i) => {
        const fill = h.locked
          ? h.chosen
            ? styles.locked
            : !segmented && styles.lockedOther
          : h.chosen && (h.going ? styles.going : styles.notGoing);
        const color = h.locked
          ? h.chosen
            ? "onLocked"
            : "onLockedMuted"
          : h.chosen
            ? h.going
              ? "onChosen"
              : "text"
            : h.open
              ? "text"
              : "textMuted";
        const content = (
          <>
            {h.chosen || (h.open && !h.locked) ? (
              <Icon name={h.going ? "check" : "close"} color={color} small />
            ) : null}
            <Text
              variant={h.chosen || h.open ? "label" : "body"}
              color={color}
              maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}
              importantForAccessibility="no"
            >
              {h.going ? ANSWER.going : ANSWER.notGoing}
            </Text>
            {h.marks.map((c) => (
              <ChildMark
                key={c.id}
                name={c.name}
                colorSlot={h.slots.get(c.id) ?? 0}
                size={home.size.keyMark}
                shaped
                grows
              />
            ))}
          </>
        );
        return (
          <View
            key={h.testID}
            style={[
              styles.cell,
              !stacked && styles.across,
              segmented
                ? styles.segment
                : [
                    styles.barHalf,
                    i === 1 && !stacked && styles.barSecond,
                    (stacked ? i === 1 : i === 0) && styles.cornerLeft,
                    i === 1 && styles.cornerRight,
                  ],
              fill,
              segmented &&
                h.chosen &&
                !h.locked &&
                (h.going ? styles.goingEdge : styles.notGoingEdge),
            ]}
          >
            {h.locked ? (
              // Not a disabled button, which would fade: a locked answer stays easy to read.
              <View
                {...(h.halfRef ? { ref: h.halfRef } : null)}
                accessible
                accessibilityRole="button"
                accessibilityLabel={h.label}
                accessibilityState={{ selected: h.chosen, disabled: true }}
                testID={h.testID}
                style={styles.half}
              >
                {content}
              </View>
            ) : (
              <Tappable
                {...(h.halfRef ? { ref: h.halfRef } : null)}
                label={h.label}
                {...(h.hint ? { hint: h.hint } : null)}
                selected={h.chosen}
                onPress={h.onPress}
                testID={h.testID}
              >
                <View style={styles.half}>{content}</View>
              </Tappable>
            )}
          </View>
        );
      })}
    </View>
  );
}

/**
 * The Going / Not going bar along the bottom of an event on Schedule's list (146) and on a chat's event card (157). Children who share the event are
 * answered with one tap; "Answer separately" opens a sheet that names each. When their answers differ or one is
 * missing, each half shows whose it is and the bar opens the sheet. Locked once the event starts.
 */
export function AnswerBar({
  event,
  slots,
  host,
}: {
  event: AnswerEvent;
  slots: ReadonlyMap<string, number>;
  host?: SheetHost | undefined;
}) {
  const styles = useStyles();
  const { answer, failed } = useAnswer(event.id, event.startsAt);
  const locked = useStarted(event.startsAt);
  const [sheet, setSheet] = useState(false);
  const linkRef = useRef<ComponentRef<typeof Tappable>>(null);
  const goingRef = useRef<ComponentRef<typeof Tappable>>(null);
  const notGoingRef = useRef<ComponentRef<typeof Tappable>>(null);
  const opener = useRef(linkRef);

  const kids = event.children;
  const shared = kids.length > 1;
  const first = kids[0]?.going ?? null;
  const agreed = kids.every((c) => c.going === first);
  const missing = kids.filter((c) => c.going === null);
  const open = missing.length === kids.length;
  const name = answerName(event);
  const when = answerWhen(event);

  const openSheet = (from: typeof linkRef) => {
    opener.current = from;
    if (host) host.open(event.id);
    else setSheet(true);
  };
  // The link goes once the answers differ or the event starts; the Going half is always there.
  const restoreFocus = () => focusNode(opener.current.current ?? goingRef.current);
  const close = () => {
    setSheet(false);
    restoreFocus();
  };
  const register = host?.register;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `restoreFocus` reads only refs.
  useEffect(() => register?.(event.id, restoreFocus), [register, event.id]);

  const half = (going: boolean): HalfProps => {
    const whose = kids.filter((c) => c.going === going);
    const ref = going ? goingRef : notGoingRef;
    const named = !shared ? [] : agreed ? kids : whose;
    return {
      going,
      chosen: whose.length > 0,
      open,
      locked,
      marks: agreed ? [] : whose,
      slots,
      label: [
        going ? ANSWER.going : ANSWER.notGoing,
        named.length > 0 ? ANSWER.forNames(listAnd(named.map((c) => c.name))) : null,
        name,
        when,
      ]
        .filter((x): x is string => x !== null)
        .join(", "),
      hint: agreed ? undefined : ANSWER.opensSheet,
      onPress: () => {
        if (!agreed) return openSheet(ref);
        if (first !== going) answer(kids.map((c) => ({ childId: c.id, going })));
      },
      testID: `answer-${going ? "going" : "not-going"}-${event.id}`,
      halfRef: ref,
    };
  };

  // The marks above the bar: everyone when one tap answers for all, otherwise those still to answer.
  const above = !shared ? [] : agreed ? kids : missing;
  const linkWords = agreed
    ? ANSWER.separately
    : ANSWER.answerFor(listAnd(missing.map((c) => c.name)));

  return (
    <View testID={`answer-bar-${event.id}`}>
      {above.length > 0 ? (
        <View style={styles.shared}>
          {above.map((c) => (
            <ChildMark
              key={c.id}
              name={c.name}
              colorSlot={slots.get(c.id) ?? 0}
              size={home.size.mark}
              shaped
              grows
            />
          ))}
          {locked ? null : (
            <View style={styles.linkBox}>
              <Tappable
                ref={linkRef}
                label={`${linkWords}, ${name}, ${when}`}
                onPress={() => openSheet(linkRef)}
                testID={`answer-separately-${event.id}`}
              >
                <View style={styles.link}>
                  <Text
                    variant="label"
                    color="onStatusInfo"
                    maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}
                    importantForAccessibility="no"
                  >
                    {linkWords}
                  </Text>
                </View>
              </Tappable>
            </View>
          )}
        </View>
      ) : null}
      {failed && !locked ? <NotSaved testID={`answer-failed-${event.id}`} /> : null}
      <AnswerHalves halves={[half(true), half(false)]} />
      {sheet ? (
        <AnswerSheet
          event={event}
          slots={slots}
          locked={locked}
          failed={failed && !locked}
          onAnswer={(childId, going) => answer([{ childId, going }])}
          onClose={close}
        />
      ) : null}
    </View>
  );
}
