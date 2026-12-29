import type { ChildSummary } from "@sm/contracts";
import { home } from "@sm/theme";
import { type ComponentRef, type Ref, useRef, useState } from "react";
import { type LayoutChangeEvent, useWindowDimensions, View } from "react-native";
import { focusNode, useInitialFocus } from "@/a11y/focus";
import {
  ChildMark,
  grownMark,
  Heading,
  Icon,
  makeStyles,
  Sheet,
  Tappable,
  Text,
  useTheme,
} from "@/ui";
import { chipNames } from "./chipNames";
import { useHomeCardStyles } from "./HomeSection";
import { keyFolds } from "./keyLines";
import { SCHEDULE_VIEW } from "./wording";

/** The key and its sheet stop growing here, as the rows do. */
const KEY_MAX_FONT_SCALE = 2;
/** Wide enough that a name in the measuring row never wraps. */
const MEASURE_WIDTH = 4000;

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: home.size.keyGap },
  button: {
    minHeight: t.size.minTapTarget,
    minWidth: t.size.minTapTarget,
    paddingHorizontal: home.size.keyPadding,
    paddingVertical: t.space.xs,
    borderRadius: t.radius.md,
    borderWidth: home.size.keyBorder,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    backgroundColor: t.color.surface,
    borderColor: t.color.border,
  },
  chosen: { backgroundColor: t.color.chosen, borderColor: t.color.accent },
  marks: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    flexShrink: 1,
    gap: t.space.xs,
  },
  shrink: { flexShrink: 1 },
  measure: {
    position: "absolute" as const,
    top: 0,
    left: 0,
    height: 0,
    overflow: "hidden" as const,
    opacity: 0,
  },
  measureRow: { width: MEASURE_WIDTH, alignItems: "flex-start" as const },
  option: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    paddingVertical: t.space.sm,
    paddingHorizontal: t.space.md,
  },
  optionName: { flex: 1 },
}));

type Kid = { id: string; name: string; colorSlot: number };

function KeyButton({ kid, chosen, onPress }: { kid: Kid; chosen: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Tappable
      label={kid.name}
      selected={chosen}
      onPress={onPress}
      testID={`schedule-chip-${kid.id}`}
    >
      <View style={[styles.button, chosen && styles.chosen]}>
        <ChildMark
          name={kid.name}
          colorSlot={kid.colorSlot}
          size={home.size.keyMark}
          shaped
          grows
        />
        <View style={styles.shrink}>
          <Text
            variant="label"
            maxFontSizeMultiplier={KEY_MAX_FONT_SCALE}
            color={chosen ? "onChosen" : "text"}
            importantForAccessibility="no"
          >
            {kid.name}
          </Text>
        </View>
        {chosen ? <Icon name="check" color="onChosen" small /> : null}
      </View>
    </Tappable>
  );
}

/** Every name in full; tapping one filters as the key does. */
function NamesSheet({
  kids,
  chosen,
  onPick,
  onClose,
}: {
  kids: readonly Kid[];
  chosen: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(titleRef);
  return (
    <Sheet testID="schedule-names-sheet" tone="page" onClose={onClose}>
      <Heading
        ref={titleRef}
        level="title"
        caps
        maxFontSizeMultiplier={KEY_MAX_FONT_SCALE}
        testID="schedule-names-title"
      >
        {SCHEDULE_VIEW.names}
      </Heading>
      <View style={card.card}>
        {kids.map((k, i) => (
          <Tappable
            key={k.id}
            label={k.name}
            selected={chosen === k.id}
            onPress={() => onPick(k.id)}
            testID={`schedule-names-${k.id}`}
          >
            <View style={[styles.option, i > 0 && card.divider]}>
              <ChildMark name={k.name} colorSlot={k.colorSlot} size={home.size.mark} shaped grows />
              <View style={styles.optionName}>
                <Text
                  variant="label"
                  maxFontSizeMultiplier={KEY_MAX_FONT_SCALE}
                  importantForAccessibility="no"
                >
                  {k.name}
                </Text>
              </View>
              {chosen === k.id ? <Icon name="check" color="onChosen" /> : null}
            </View>
          </Tappable>
        ))}
      </View>
    </Sheet>
  );
}

/**
 * Schedule's child key (145): each child's mark and name, which says whose the marks on the rows are and filters by a tap; a second tap
 * brings everyone back. Names are never shortened: when they need more than two lines the key folds into one "Names" button (with
 * the chosen child beside it) that opens them all in a sheet. For two or more children.
 */
export function ChildKey({
  kids: list,
  chosen,
  onChoose,
}: {
  kids: readonly ChildSummary[];
  chosen: string | null;
  onChoose: (childId: string | null) => void;
}) {
  const styles = useStyles();
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  const names = chipNames(list);
  const kids: Kid[] = list.map((k) => ({
    id: k.id,
    name: names.get(k.id) ?? k.firstName,
    colorSlot: k.colorSlot,
  }));
  const [room, setRoom] = useState(0);
  const [nameWidths, setNameWidths] = useState<Readonly<Record<string, number>>>({});
  const [open, setOpen] = useState(false);
  const namesRef: Ref<ComponentRef<typeof Tappable>> = useRef(null);

  const chrome =
    grownMark(home.size.keyMark, fontScale) +
    t.space.sm +
    2 * (home.size.keyPadding + home.size.keyBorder);
  const widths = kids.map((k) => nameWidths[k.id]);
  // Until every name is measured the key stays open.
  const known = widths.filter((w): w is number => w !== undefined);
  const folded =
    room > 0 &&
    known.length === kids.length &&
    keyFolds(
      known.map((w) => w + chrome),
      room,
      home.size.keyGap,
      t.space.lg + t.space.sm,
    );

  const toggle = (id: string) => onChoose(chosen === id ? null : id);
  const close = () => {
    setOpen(false);
    focusNode(namesRef.current);
  };
  const shown = folded ? kids.filter((k) => k.id === chosen) : kids;
  return (
    <View
      testID="schedule-key"
      onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.width)}
    >
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.measureRow}>
          {kids.map((k) => (
            <Text
              key={k.id}
              variant="label"
              maxFontSizeMultiplier={KEY_MAX_FONT_SCALE}
              testID={`schedule-key-measure-${k.id}`}
              onLayout={(e: LayoutChangeEvent) => {
                const { width } = e.nativeEvent.layout;
                setNameWidths((w) => (w[k.id] === width ? w : { ...w, [k.id]: width }));
              }}
            >
              {k.name}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.row}>
        {shown.map((k) => (
          <KeyButton
            key={k.id}
            kid={k}
            chosen={chosen === k.id}
            onPress={() => {
              toggle(k.id);
              // Folded, the button goes with the choice it clears: focus moves to the one beside it.
              if (folded) focusNode(namesRef.current);
            }}
          />
        ))}
        {folded ? (
          <Tappable
            ref={namesRef}
            label={SCHEDULE_VIEW.names}
            onPress={() => setOpen(true)}
            testID="schedule-names"
          >
            <View style={styles.button}>
              <View style={styles.marks}>
                {kids.map((k) => (
                  <ChildMark
                    key={k.id}
                    name={k.name}
                    colorSlot={k.colorSlot}
                    size={home.size.keyMark}
                    shaped
                    grows
                  />
                ))}
              </View>
              <Text
                variant="label"
                maxFontSizeMultiplier={KEY_MAX_FONT_SCALE}
                importantForAccessibility="no"
              >
                {SCHEDULE_VIEW.names}
              </Text>
              <Icon name="chevron" small />
            </View>
          </Tappable>
        ) : null}
      </View>
      {open && folded ? (
        <NamesSheet
          kids={kids}
          chosen={chosen}
          onPick={(id) => {
            toggle(id);
            close();
          }}
          onClose={close}
        />
      ) : null}
    </View>
  );
}
