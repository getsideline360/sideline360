/**
 * Every string Home and the Schedule list say (specs/015-home-tabs contracts/api.md "Wording"). Event words are today's
 * (`@sm/domain`: `eventTitle`, `eventLine`, `changedText`, `dayLabel`, `listAnd`; `features/schedules/wording`); only the 015 ones are here.
 * Dates and times come from `@sm/domain`, never from `Intl`.
 */
import {
  changedText,
  dayLabel,
  eventLine,
  eventTitle,
  formatShortDate,
  listAnd,
  timeLabel,
  weekdayName,
} from "@sm/domain";
import type { FamilyEvent } from "./familyApi";

export const HOME = {
  nextUp: "Next up",
  changes: "Changes",
  comingUp: "Coming up",
  caughtUp: "You're all caught up",
  next: "Next:",
  fullSchedule: "Full schedule",
  admin: "Admin",
  adminMode: "Admin mode",
  account: "Account",
  activity: "Activity",
  scheduleHeading: "Schedule",
  nothingScheduled: "Nothing scheduled",
  changed: "Changed",
  newTime: "New time",
  newDay: "New day",
  newPlace: "New place",
  newArrive: "New arrive time",
  newEnd: "New end time",
  home: "Home",
} as const;

/** "2027-09-11" from a phone's date (its own zone). */
export function isoOfDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const kindWord = (e: Pick<FamilyEvent, "kind">): string =>
  e.kind === "game" ? "Game" : "Practice";

/** "Hawks 10U · Game vs Riverside". */
export const cardTitle = (e: FamilyEvent): string => `${e.team.name} · ${eventTitle(e)}`;

/** Home's name for an event: "Comets K–2 Practice", "Hawks 10U vs Riverside", "Hawks 10U at Eastview" (away). */
export const eventName = (
  e: Pick<FamilyEvent, "kind" | "opponent" | "homeAway" | "team">,
): string =>
  e.kind === "game"
    ? `${e.team.name} ${e.homeAway === "away" ? "at" : "vs"} ${e.opponent ?? "TBD"}`
    : `${e.team.name} ${kindWord(e)}`;

/** The Next up card's name: `eventName`, and a home game says so ("away" already reads "at"). */
export const cardName = (e: Parameters<typeof eventName>[0]): string =>
  e.kind === "game" && e.homeAway === "home" ? `${eventName(e)} · ${HOME.home}` : eventName(e);

/** "Tue 6:00 PM · Arrive 5:45 PM": the line under a Home row. */
export const whenLine = (e: Pick<FamilyEvent, "date" | "startTime" | "arriveTime">): string =>
  [
    `${weekdayName(e.date).slice(0, 3)} ${timeLabel(e.startTime)}`,
    e.arriveTime ? arriveLine(e.arriveTime) : null,
  ]
    .filter((x): x is string => x !== null)
    .join(" · ");

/**
 * What Home says about a changed event: a short headline for what moved and what it was before ("New time", "10:00 AM").
 * A moved start or day leads; a place, arrive or end time change on its own is named for itself.
 */
export function changeNotice(
  e: Pick<FamilyEvent, "changed">,
): { headline: string; was: string | null } | null {
  if (!e.changed) return null;
  const { date, startTime, endTime, arriveTime, location } = e.changed.was;
  const time = (t: string | null | undefined) => (t ? timeLabel(t) : null);
  const say = (headline: string, ...parts: (string | null | undefined)[]) => ({
    headline,
    was: parts.filter((x): x is string => !!x).join(", ") || null,
  });
  if (date !== undefined || startTime !== undefined)
    return say(
      startTime !== undefined ? HOME.newTime : HOME.newDay,
      date === undefined ? null : dayLabel(date),
      time(startTime),
      location,
    );
  if (location !== undefined) return say(HOME.newPlace, location);
  if (arriveTime !== undefined) return say(HOME.newArrive, time(arriveTime));
  if (endTime !== undefined) return say(HOME.newEnd, time(endTime));
  return say(HOME.changed);
}

/** The change in one spoken piece: "New time, was 10:00 AM". */
export const spokenChange = (e: Pick<FamilyEvent, "changed">): string | null => {
  const n = changeNotice(e);
  if (!n) return null;
  return n.was === null ? n.headline : `${n.headline}, was ${n.was}`;
};

/** Holds "5:30 PM" together when a line wraps at large text. */
export const unbroken = (s: string): string => s.replace(/ (AM|PM)\b/g, "\u00a0$1");

/** A Home row's date tile: "SEP" and "9". */
export const dateTile = (date: string): { month: string; day: string } => ({
  month: dayLabel(date).split(" ")[1]?.toUpperCase() ?? "",
  day: String(Number(date.slice(8, 10))),
});

/** "Arrive 8:30 AM". */
export const arriveLine = (time: string): string => `Arrive ${timeLabel(time)}`;

/** "Ava and Ben": the adult's children on the event's team. */
export const childNames = (e: FamilyEvent): string => listAnd(e.children.map((c) => c.name));

/** The child whose event page a tap opens: the server sends the children by display name, so the first is first by first name. */
export const firstChild = (e: FamilyEvent): FamilyEvent["children"][number] => {
  const first = e.children[0];
  if (!first) throw new Error("a family event always has a child");
  return first;
};

/** The unchanged "Changed: was …" sentence of today's schedule rows. */
export const changedLine = (e: FamilyEvent): string | null => changedText(e);

/** A row's team-and-event line: "Hawks 10U · Game vs Riverside · 9:00 AM". */
export const rowTitle = (e: FamilyEvent): string => `${e.team.name} · ${eventLine(e)}`;

/** Needs you (specs/016-needs-you contracts/api.md "Wording"). `children` is `listAnd` of the names, in the server's order. */
export const NEEDS = {
  heading: "To do",
  signUp: (children: string, season: string, closeDate: string | null): string =>
    closeDate === null
      ? `${children} · ${season} sign-up is open`
      : `${children} · ${season} sign-up closes ${formatShortDate(closeDate)}`,
  signUpButton: "Sign up",
  signUpSpoken: (children: string, season: string): string => `Sign up ${children} for ${season}`,
} as const;

/** The Schedule tab's List / Month switch, child chips and Month view (specs/017-schedule-month plan "Wording"). */
export const SCHEDULE_VIEW = {
  list: "List",
  month: "Month",
  names: "Names",
  today: "Today",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  weekdays: ["M", "T", "W", "T", "F", "S", "S"],
  nothingThisDay: "Nothing on this day",
  nothingThisMonth: "Nothing scheduled this month",
  seeMoreInMonth: "See more in Month",
  nothingInWeeks: "Nothing in the next 4 weeks",
} as const;

/** Going / Not going on Schedule's list (specs/146-going-not-going). */
export const ANSWER = {
  going: "Going",
  notGoing: "Not going",
  separately: "Answer separately",
  answerFor: (names: string): string => `Answer for ${names}`,
  forNames: (names: string): string => `for ${names}`,
  opensSheet: "Opens each child's answer",
  notSaved: "Not saved. Try again.",
  done: "Done",
} as const;

/** "Add these to my phone's calendar" (specs/017-schedule-month US2, plan "Wording"). */
export const CALENDAR = {
  link: "Add these to my phone's calendar",
  getting: "Getting events…",
  question: (n: number): string => `Add ${n} event${n === 1 ? "" : "s"} to your phone's calendar?`,
  body: "Changes made later won't update your calendar.",
  add: "Add",
  cancel: "Cancel",
  added: (added: number, already: number): string =>
    added === 0
      ? already === 1
        ? "It was already there"
        : `All ${already} were already there`
      : already === 0
        ? `${added} event${added === 1 ? "" : "s"} added`
        : `${added} event${added === 1 ? "" : "s"} added · ${already} ${already === 1 ? "was" : "were"} already there`,
  denied: "Calendar access is off. Turn it on in Settings to add events.",
  openSettings: "Open Settings",
  failed: "Couldn't add the events. Try again.",
  nothing: "Nothing to add: every event is cancelled or over.",
  notes: (children: string): string => `${children} · from the Sports app`,
} as const;

/** A This week row's time line: "9:00 AM · arrive by 8:15 AM", or "Now 11:00 AM · was 10:00 AM" when the start moved. */
export const weekTimeLine = (e: FamilyEvent): string => {
  const time = timeLabel(e.startTime);
  const was = e.changed?.was.startTime;
  const when = was === undefined ? time : `Now ${time} · was ${timeLabel(was)}`;
  return e.arriveTime ? `${when} · arrive by ${timeLabel(e.arriveTime)}` : when;
};

/** The "Changed: was …" sentence a This week row adds, unless the start time alone moved (its time line says that). */
export const weekChangedLine = (e: FamilyEvent): string | null => {
  const was = e.changed?.was;
  if (!was) return null;
  const onlyStart = Object.keys(was).every((k) => k === "startTime");
  return onlyStart ? null : changedLine(e);
};

/** A This week row's date block: "THU" and "9". */
export const dateBlock = (date: string): { weekday: string; day: string } => ({
  weekday: weekdayName(date).slice(0, 3).toUpperCase(),
  day: String(Number(date.slice(8, 10))),
});
