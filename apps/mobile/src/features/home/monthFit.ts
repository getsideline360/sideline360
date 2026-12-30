import { home } from "@sm/theme";
import { grownMark } from "@/ui";

const DAYS = 7;
/** Every line of the grid stops growing here, as the rows do. */
export const DAY_MAX_FONT_SCALE = 2;

export type MonthFit = {
  /** How far the card reaches into the page's side padding, each side. */
  bleed: number;
  /** The card's own padding, each side. */
  inset: number;
  /** One letter for each weekday: the short names don't fit. */
  letters: boolean;
  /** Two marks need two lines. */
  wraps: boolean;
};

/**
 * How the month's card fits a phone (148 A9). Seven days of at least `minDay` come first: a narrow phone gives up the card's padding,
 * then some of the page's, which only the card crosses (the title and key above it stay put between List and Month).
 */
export function monthFit(o: {
  /** The page's content width, its side padding taken off. */
  room: number;
  pagePadding: number;
  /** The card's border, one side. */
  border: number;
  minDay: number;
  fontScale: number;
}): MonthFit {
  const scale = Math.min(Math.max(o.fontScale, 1), DAY_MAX_FONT_SCALE);
  const spare = (o.room - DAYS * o.minDay - 2 * o.border) / 2;
  const bleed = Math.min(Math.max(-spare, 0), o.pagePadding);
  const inset = Math.min(Math.max(spare, 0), home.size.monthInset);
  const day = (o.room + 2 * (bleed - inset - o.border)) / DAYS;
  const marks = 2 * grownMark(home.size.dayMark, scale) + home.size.dayMarkGap;
  return {
    bleed,
    inset,
    letters: day < home.size.weekdayName * scale,
    wraps: marks > day - 2 * home.size.dayOutline,
  };
}
