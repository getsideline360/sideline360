import { home } from "@sm/theme";
import { type ComponentRef, useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { Button, ChildMark, Heading, makeStyles, Sheet, Text } from "@/ui";
import {
  ANSWER_MAX_FONT_SCALE,
  ANSWER_STACK_FROM_FONT_SCALE,
  AnswerHalves,
  answerName,
  answerWhen,
  NotSaved,
} from "./AnswerBar";
import type { AnswerEvent } from "./useAnswer";
import { ANSWER } from "./wording";

const useStyles = makeStyles((t) => ({
  child: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.sm },
  childStacked: {
    flexDirection: "column" as const,
    alignItems: "stretch" as const,
    gap: t.space.sm,
  },
  who: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    minWidth: home.size.rowText / 2,
  },
  name: { flexShrink: 1 },
  halves: { flex: 1 },
}));

/** Each child by name with their own Going / Not going (146). A tap saves at once; "Done" only closes. */
export function AnswerSheet({
  event,
  slots,
  locked,
  failed,
  onAnswer,
  onClose,
}: {
  event: AnswerEvent;
  slots: ReadonlyMap<string, number>;
  locked: boolean;
  failed: boolean;
  onAnswer: (childId: string, going: boolean) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const stacked = useWindowDimensions().fontScale >= ANSWER_STACK_FROM_FONT_SCALE;
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(titleRef);
  const name = answerName(event);
  const when = answerWhen(event);
  return (
    <Sheet testID="answer-sheet" tone="page" onClose={onClose}>
      <View>
        <Heading
          ref={titleRef}
          level="heading"
          caps
          maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}
          testID="answer-sheet-title"
        >
          {name}
        </Heading>
        <Text variant="caption" tone="muted" maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}>
          {when}
        </Text>
      </View>
      {event.children.map((c) => {
        const half = (going: boolean) => ({
          going,
          chosen: c.going === going,
          open: c.going === null,
          locked,
          marks: [],
          slots,
          label: `${going ? ANSWER.going : ANSWER.notGoing}, ${ANSWER.forNames(c.name)}, ${name}, ${when}`,
          onPress: () => {
            if (c.going !== going) onAnswer(c.id, going);
          },
          testID: `answer-sheet-${going ? "going" : "not-going"}-${c.id}`,
        });
        return (
          <View key={c.id} style={stacked ? styles.childStacked : styles.child}>
            <View style={styles.who}>
              <ChildMark
                name={c.name}
                colorSlot={slots.get(c.id) ?? 0}
                size={home.size.mark}
                shaped
                grows
              />
              <View style={styles.name}>
                <Text variant="label" maxFontSizeMultiplier={ANSWER_MAX_FONT_SCALE}>
                  {c.name}
                </Text>
              </View>
            </View>
            <View style={stacked ? null : styles.halves}>
              <AnswerHalves segmented halves={[half(true), half(false)]} />
            </View>
          </View>
        );
      })}
      {failed ? <NotSaved testID="answer-sheet-failed" /> : null}
      <Button label={ANSWER.done} onPress={onClose} testID="answer-sheet-done" />
    </Sheet>
  );
}
