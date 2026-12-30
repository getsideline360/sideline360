/**
 * The child sheet's own strings (specs/018-child-page plan "Wording", 119b). Event words are today's (`@sm/domain`,
 * `features/schedules/wording`, Home's `arriveLine`); sign-up words are 016's `NEEDS` without the children prefix.
 */
import type { ScheduleEvent } from "@sm/contracts";
import { dayLabel, formatShortDate, timeLabel, timeRange } from "@sm/domain";
import { nextLine } from "@/features/schedules/NextBox";

export const CHILD_PAGE = {
  title: "Child profile",
  edit: "Edit",
  editSpoken: "Edit details",
  nextUp: "Next up",
  nothingScheduled: "Nothing scheduled",
  more: "More options",
  activity: "Activity",
  leave: "leave as guardian",
  done: "Done",
  team: "Team",
  details: "Player details",
  born: "Date of birth",
  goesBy: "Goes by",
  jersey: "Jersey size",
  health: "Health note",
  onFile: "On file",
  noneGiven: "None given",
  allDetails: "All details",
  allDetailsAbout: "Address, emergency contacts, doctor, insurance, school",
  documents: "Documents",
  view: "View",
  moreSection: "More",
  guardians: "Guardians",
} as const;

/** "Game · Sat, Dec 19 · 9:00 AM" / "Practice · Tue, Sep 7 · 6:00–7:30 PM". */
export const whenLine = (e: ScheduleEvent): string =>
  `${e.kind === "game" ? "Game" : "Practice"} · ${dayLabel(e.date)} · ${
    e.kind === "game" ? timeLabel(e.startTime) : timeRange(e.startTime, e.endTime)
  }`;

/** "Then: Game vs Helotes Hawks · Sat, Sep 11 · 9:00 AM" (the next open event after a cancelled one). */
export const thenLine = (e: ScheduleEvent): string => `Then: ${nextLine(e)}`;

/** "Spring 2028 sign-up closes Jan 15, 2028" / "Spring 2028 sign-up is open". */
export const signUpLine = (season: string, closeDate: string | null): string =>
  closeDate === null
    ? `${season} sign-up is open`
    : `${season} sign-up closes ${formatShortDate(closeDate)}`;
