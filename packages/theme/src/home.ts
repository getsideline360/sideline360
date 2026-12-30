// Parent Home in the sign-in look (brief 060, docs/design.md). Only Home reads these; the rest of the app keeps
// direction G. Colours that a text role needs are mapped into `homeTheme` (index.ts); the rest are read from here.
import { contrastRatio, REQUIRED_RATIO } from "./contrast";
import { onboarding } from "./onboarding";

export const home = {
  color: {
    navy: onboarding.color.navy,
    navyTop: "#0E2042",
    navyBottom: "#061020",
    onNavy: "#FFFFFF",
    onNavySoft: "#C3CFE0",
    /** The big time on navy, nothing else. */
    time: onboarding.color.accent,
    /** "New time · was …" on navy, and the changed card's edge. */
    changedOnNavy: "#FFD078",
    changedEdge: "#C99335",
    changedOnSurface: "#7A4B00",
    cancelledOnSurface: "#A81B1B",
    cancelledCard: "#45536B",
    onCancelledSoft: "#E3E9F2",
    /** The card's bottom row: a light wash over the navy, and a solid navy on the grey-blue card. */
    placeRow: "#FFFFFF12",
    placeRowLine: "#FFFFFF26",
    placeRowSolid: "#0E2042",
    placeIcon: "#9CC8FF",
    headerButton: "#1E2939",
    link: "#0053CC",
    tile: "#EFF4FA",
    count: "#EAF2FF",
    countText: "#0050C8",
    cardLine: onboarding.color.line,
    rowLine: "#E8EDF3",
    control: onboarding.color.subtle,
    /** Schedule (145): the chosen name in the child key. */
    chosen: "#DCEBFF",
    onChosen: "#0047B3",
    /** Schedule (145): the start-time tile of an event with a new time, and of a cancelled one. */
    changedTile: "#FFF0D2",
    cancelledTile: "#EDF1F6",
    /** Schedule (146): the Going / Not going bar. The chosen "Not going" half, and both halves once the event has started. */
    notGoing: "#DDE4ED",
    notGoingEdge: onboarding.color.muted,
    locked: "#EDF1F6",
    onLocked: "#334155",
    lockedOther: onboarding.color.background,
    onLockedOther: onboarding.color.subtle,
    /** The bar's own lines, and the outline of the two halves in the sheet. */
    barLine: "#CBD5E1",
    segmentLine: onboarding.color.lineStrong,
    switchTrack: onboarding.color.line,
    shadow: "#0F172A",
  },
  size: {
    emblem: 31,
    /** The emblem is the left square of the wide logo file. */
    logoAspect: onboarding.size.logoAspect,
    headerCircle: 31,
    adminChip: 34,
    dateTile: 39,
    /** Schedule (145): the start-time tile, a row, the child key and the List / Month switch. */
    timeTile: 52,
    scheduleRow: 62,
    keyMark: 22,
    keyGap: 6,
    keyPadding: 9,
    keyBorder: 1.5,
    switchHalf: 86,
    switchInset: 3,
    mark: 26,
    /** Schedule's month (148): a day, taller when its marks take two lines; its outline, marks and one-child dot. */
    day: 46,
    dayWrapped: 64,
    dayOutline: 2,
    dayMark: 16,
    dayMarkGap: 3,
    dayDot: 7,
    /** The room "Wed" needs; the card's side padding where the phone is wide enough. */
    weekdayName: 32,
    monthInset: 6,
    edge: 1.5,
    cancelIcon: 33,
    /** A row's text keeps at least this width; the date and mark move to another line first (large text). */
    rowText: 160,
  },
  radius: { card: 15, hero: 16, tile: 9, switch: 13, switchHalf: 10, day: 10 },
  shadow: { opacity: 0.07, radius: 3, offsetY: 1, elevation: 1 },
  /** Under the Next up card. */
  heroShadow: { opacity: 0.24, radius: 7, offsetY: 5, elevation: 4 },
} as const;

const c = home.color;
/** Every text or icon colour on the ground it is drawn on. The washes are checked on the colour under them. */
export const HOME_PAIRS: ReadonlyArray<{
  fg: string;
  bg: string;
  use: keyof typeof REQUIRED_RATIO;
}> = [
  { fg: c.onNavy, bg: c.navy, use: "text" },
  { fg: c.onNavy, bg: c.headerButton, use: "text" },
  { fg: c.onNavy, bg: c.navyTop, use: "text" },
  { fg: c.onNavy, bg: c.navyBottom, use: "text" },
  { fg: c.onNavySoft, bg: c.navyTop, use: "text" },
  { fg: c.onNavySoft, bg: c.navyBottom, use: "text" },
  { fg: c.time, bg: c.navyTop, use: "largeText" },
  { fg: c.time, bg: c.navyBottom, use: "largeText" },
  { fg: c.changedOnNavy, bg: c.navyTop, use: "text" },
  { fg: c.placeIcon, bg: c.navyTop, use: "ui" },
  { fg: c.onNavy, bg: c.cancelledCard, use: "text" },
  { fg: c.onCancelledSoft, bg: c.cancelledCard, use: "text" },
  { fg: c.onNavySoft, bg: c.cancelledCard, use: "text" },
  { fg: c.onNavy, bg: c.placeRowSolid, use: "text" },
  { fg: onboarding.color.text, bg: onboarding.color.surface, use: "text" },
  { fg: onboarding.color.muted, bg: onboarding.color.surface, use: "text" },
  { fg: c.changedOnSurface, bg: onboarding.color.surface, use: "text" },
  { fg: c.cancelledOnSurface, bg: onboarding.color.surface, use: "text" },
  { fg: c.link, bg: onboarding.color.background, use: "text" },
  { fg: c.link, bg: c.tile, use: "text" },
  { fg: onboarding.color.text, bg: c.tile, use: "text" },
  { fg: c.countText, bg: c.count, use: "text" },
  { fg: c.control, bg: onboarding.color.surface, use: "ui" },
  { fg: c.onChosen, bg: c.chosen, use: "text" },
  { fg: c.onChosen, bg: onboarding.color.surface, use: "ui" },
  { fg: onboarding.color.primary, bg: c.chosen, use: "ui" },
  { fg: c.changedOnSurface, bg: c.changedTile, use: "text" },
  { fg: onboarding.color.text, bg: c.changedTile, use: "text" },
  { fg: onboarding.color.muted, bg: c.cancelledTile, use: "text" },
  { fg: onboarding.color.muted, bg: c.switchTrack, use: "text" },
  { fg: onboarding.color.text, bg: c.notGoing, use: "text" },
  { fg: c.notGoingEdge, bg: c.notGoing, use: "ui" },
  { fg: c.onLocked, bg: c.locked, use: "text" },
  { fg: c.onLockedOther, bg: c.lockedOther, use: "text" },
  { fg: c.link, bg: onboarding.color.surface, use: "text" },
  // Schedule's month (148): a past day, the chosen day's number and icon, its outline, the one-child dot.
  { fg: c.control, bg: onboarding.color.surface, use: "text" },
  { fg: onboarding.color.onPrimary, bg: onboarding.color.primary, use: "text" },
  { fg: onboarding.color.primary, bg: onboarding.color.surface, use: "ui" },
  { fg: c.link, bg: onboarding.color.surface, use: "ui" },
];

for (const { fg, bg, use } of HOME_PAIRS) {
  const ratio = contrastRatio(fg, bg);
  if (ratio < REQUIRED_RATIO[use]) {
    throw new Error(
      `Home contrast ${fg}/${bg} (${use}) is ${ratio.toFixed(2)}, needs ${REQUIRED_RATIO[use]}`,
    );
  }
}
