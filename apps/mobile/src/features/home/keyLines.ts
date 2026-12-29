/** The child key stays open on this many lines; past it, it folds into "Names" (145 A5). */
export const KEY_MAX_LINES = 2;

/** Lines that buttons of these widths take in a wrapping row. One wider than the row wraps its own text, so it counts as several. */
export function linesOf(widths: readonly number[], room: number, gap: number): number {
  let lines = 0;
  let used = 0;
  for (const w of widths) {
    if (lines > 0 && used + gap + w <= room) {
      used += gap + w;
      continue;
    }
    lines += Math.max(1, Math.ceil(w / room));
    used = Math.min(w, room);
  }
  return lines;
}

/**
 * Whether the key must fold. The chosen child's button is wider by its tick (`tick`), so every choice is tried: tapping a name never
 * folds the key under the finger.
 */
export function keyFolds(
  widths: readonly number[],
  room: number,
  gap: number,
  tick: number,
): boolean {
  return widths.some(
    (_, chosen) =>
      linesOf(
        widths.map((w, i) => (i === chosen ? w + tick : w)),
        room,
        gap,
      ) > KEY_MAX_LINES,
  );
}
