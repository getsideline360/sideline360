import { childColor, childColors, fontFor, home } from "@sm/theme";
import { Text as RNText, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { makeStyles } from "./theme";

/** The mark's own size is fixed, so its letter scales only this far, the floor the a11y check allows (the name beside it scales fully). */
const MARK_MAX_FONT_SCALE = 2;
const DEFAULT_SIZE = 32;
/** A mark that `grows` keeps up with the user's text size to here: enough to hold the largest letter in every shape. */
const MARK_MAX_GROWTH = 1.5;

/** The size a `grows` mark is drawn at. */
export const grownMark = (size: number, fontScale: number): number =>
  Math.round(size * Math.min(Math.max(fontScale, 1), MARK_MAX_GROWTH));

/** One shape per colour slot, on a 24 x 24 canvas with room for a 2-unit ring. */
const SHAPES = {
  circle: "M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22z",
  square: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z",
  diamond: "M12 1l11 11-11 11L1 12z",
  hexagon: "M12 1l10 5.500v11L12 23 2 17.500v-11z",
  shield: "M2.500 2.500h19V12c0 5.500-4 9-9.500 11-5.500-2-9.500-5.500-9.500-11z",
  arch: "M2 22.500V12a10 10.500 0 0 1 20 0v10.500z",
} as const;

export type ChildShape = keyof typeof SHAPES;
const SHAPE_ORDER: readonly ChildShape[] = [
  "circle",
  "square",
  "diamond",
  "hexagon",
  "shield",
  "arch",
];

/** The shape for a child's slot; it repeats with the colours, so a child keeps one pairing. */
export function childShape(slot: number): ChildShape {
  const n = childColors.length;
  return SHAPE_ORDER[((Math.trunc(slot) % n) + n) % n] as ChildShape;
}

const useStyles = makeStyles((t) => ({
  box: { alignItems: "center" as const, justifyContent: "center" as const },
  circle: { borderRadius: t.radius.full },
  shape: { position: "absolute" as const, top: 0, left: 0 },
  letter: {
    color: t.color.onAccent,
    // The heading role is the 800 weight (the face, or the weight with the system-font fallback).
    ...fontFor(t, "heading"),
    textAlign: "center" as const,
  },
  // On a shape the letter is the body face in bold: the heading face of the Home look is too tall for the mark.
  shapedLetter: { ...fontFor(t, "label") },
}));

/** The letter a child's mark shows: the first letter of their name, capitalised ("" for a blank name). */
export function childLetter(name: string): string {
  const first = Array.from(name.trim())[0];
  return first === undefined ? "" : first.toUpperCase();
}

export type ChildMarkProps = {
  name: string;
  /** From the API (`colorSlot`): picks one of six colours, repeating after the sixth. */
  colorSlot: number;
  size?: number;
  /** Also tell children apart by shape (060; Home only until the other screens take the new look). */
  shaped?: boolean;
  /** Draw the mark larger at large text, so its letter stays inside the shape (Schedule, 145). */
  grows?: boolean;
  /** A ring round a shaped mark, for dark grounds. */
  ring?: boolean;
  testID?: string;
};

/**
 * The child's colour and letter, a white letter on a circle (or, `shaped`, on the child's shape). Always drawn next to the
 * child's name, so it is hidden from assistive tech (the name carries the meaning; colour is never the only cue).
 */
export function ChildMark({
  name,
  colorSlot,
  size: base = DEFAULT_SIZE,
  shaped = false,
  grows = false,
  ring = false,
  testID,
}: ChildMarkProps) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const size = grows ? grownMark(base, fontScale) : base;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID={testID}
      style={[
        styles.box,
        { width: size, height: size },
        !shaped && [styles.circle, { backgroundColor: childColor(colorSlot) }],
      ]}
    >
      {shaped ? (
        <Svg width={size} height={size} viewBox="0 0 24 24" style={styles.shape}>
          <Path
            d={SHAPES[childShape(colorSlot)]}
            fill={childColor(colorSlot)}
            {...(ring ? { stroke: home.color.onNavy, strokeWidth: 2 } : null)}
          />
        </Svg>
      ) : null}
      <RNText
        importantForAccessibility="no"
        maxFontSizeMultiplier={MARK_MAX_FONT_SCALE}
        style={[styles.letter, shaped && styles.shapedLetter, { fontSize: Math.round(base * 0.4) }]}
      >
        {childLetter(name)}
      </RNText>
    </View>
  );
}
