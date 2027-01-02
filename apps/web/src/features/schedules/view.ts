import { isApiError, NetworkError } from "@sm/api-client";
import type {
  CancelReason,
  EventKind,
  HistoryEntry,
  HomeAway,
  PreviewIssue,
  SeasonSchedule,
  SeasonScheduleRow,
} from "@sm/contracts";
import { dayLabel, reasonLabel, timeLabel, timeRange } from "@sm/domain";

export type KindFilter = "all" | EventKind;
export type DatesFilter = "season" | "past";

export type ScheduleFailure = "denied" | "conflict" | "error";

export type DateGroup = {
  date: string;
  heading: string;
  preSeason: boolean;
  items: SeasonScheduleRow[];
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function monthTick(date: string): { month: string; day: string } {
  const [, month, day] = date.split("-");
  return { month: MONTHS[Number(month) - 1] ?? "", day: String(Number(day)) };
}

export function rowTitle(
  row: Pick<SeasonScheduleRow, "kind" | "opponent" | "team" | "homeAway">,
): string {
  if (row.kind === "practice") return `${row.team.name} · Practice`;
  if (row.homeAway === "away") return `${row.team.name} at ${row.opponent ?? "TBD"}`;
  return `${row.team.name} vs. ${row.opponent ?? "TBD"}`;
}

export function kindPill(row: Pick<SeasonScheduleRow, "kind" | "homeAway">): string {
  if (row.kind === "practice") return "Practice";
  if (row.homeAway === "away") return "Away";
  return "Home";
}

export function rowTone(
  row: Pick<SeasonScheduleRow, "kind" | "homeAway">,
): "home" | "away" | "practice" {
  if (row.kind === "practice") return "practice";
  if (row.homeAway === "away") return "away";
  return "home";
}

export function rowDetail(row: SeasonScheduleRow): string {
  const when =
    row.kind === "game"
      ? `Kickoff ${timeLabel(row.startTime)}`
      : `Starts ${timeLabel(row.startTime)}`;
  return `${row.location} · ${when}`;
}

export function arriveChip(arriveTime: string | null): string | null {
  return arriveTime ? `✓ Arrival Time Set · ${timeLabel(arriveTime)}` : null;
}

export function cancelledChip(row: SeasonScheduleRow): string | null {
  if (!row.cancelled) return null;
  return `Cancelled · ${reasonLabel(row.cancelled.reason, row.cancelled.reasonText)}`;
}

const CHANGED_LABELS: Record<string, string> = {
  date: "date",
  startTime: "start time",
  endTime: "end time",
  arriveTime: "arrival",
  location: "location",
};

export function changedWasLabel(was: object): string {
  const fields = Object.keys(was).map((field) => CHANGED_LABELS[field] ?? field);
  return fields.length > 0 ? `Changed · ${fields.join(", ")}` : "Changed";
}

export function changedChip(row: SeasonScheduleRow): string | null {
  return row.changed ? changedWasLabel(row.changed.was) : null;
}

export function filterByKind(
  items: readonly SeasonScheduleRow[],
  kind: KindFilter,
): SeasonScheduleRow[] {
  if (kind === "all") return [...items];
  return items.filter((item) => item.kind === kind);
}

export function groupByDate(
  items: readonly SeasonScheduleRow[],
  seasonStart: string | null,
): DateGroup[] {
  const groups: DateGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) {
      last.items.push(item);
      continue;
    }
    groups.push({
      date: item.date,
      heading: groupHeading(item.date, [item], Boolean(seasonStart && item.date < seasonStart)),
      preSeason: Boolean(seasonStart && item.date < seasonStart),
      items: [item],
    });
  }
  for (const group of groups) {
    group.heading = groupHeading(group.date, group.items, group.preSeason);
  }
  return groups;
}

function groupHeading(
  date: string,
  items: readonly SeasonScheduleRow[],
  preSeason: boolean,
): string {
  const day = dayLabel(date);
  if (preSeason) return `${day} · Pre-Season`;
  if (items.every((item) => item.kind === "practice")) return `${day} · Practices`;
  if (items.every((item) => item.kind === "game")) return `${day} · Game Day`;
  return day;
}

export function kindCounts(items: readonly SeasonScheduleRow[]): {
  all: number;
  games: number;
  practices: number;
} {
  return {
    all: items.length,
    games: items.filter((item) => item.kind === "game").length,
    practices: items.filter((item) => item.kind === "practice").length,
  };
}

export function countsLine(schedule: Pick<SeasonSchedule, "counts">): string {
  const { toCome, cancelledToCome, past } = schedule.counts;
  const parts = [`${toCome} to come`];
  if (cancelledToCome > 0) parts.push(`${cancelledToCome} cancelled`);
  parts.push(`${past} past`);
  return parts.join(" · ");
}

export function teamsForDivision(
  schedule: Pick<SeasonSchedule, "divisions">,
  divisionId: string | null,
): { id: string; name: string; archived: boolean; divisionId: string; divisionName: string }[] {
  const divisions = divisionId
    ? schedule.divisions.filter((division) => division.id === divisionId)
    : schedule.divisions;
  return divisions.flatMap((division) =>
    division.teams.map((team) => ({
      ...team,
      divisionId: division.id,
      divisionName: division.name,
    })),
  );
}

export function mapScheduleFailure(error: unknown): ScheduleFailure {
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return "conflict";
  }
  if (isApiError(error) && (error.status === 403 || error.status === 404)) {
    return "denied";
  }
  return "error";
}

export function failureMessage(kind: ScheduleFailure, error: unknown): string {
  switch (kind) {
    case "denied":
      return "You don’t have access to this schedule.";
    case "conflict":
      return "Someone else changed this event. Reload and try again.";
    case "error":
      return error instanceof NetworkError
        ? "The request failed. Check the connection and try again."
        : "The request failed. Try again.";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function eventDrawerTitle(detail: {
  event: { kind: EventKind; opponent: string | null; homeAway: HomeAway | null };
  team: { name: string };
}): string {
  if (detail.event.kind === "practice") return `${detail.team.name} · Practice`;
  if (detail.event.homeAway === "away") {
    return `${detail.team.name} at ${detail.event.opponent ?? "TBD"}`;
  }
  return `${detail.team.name} vs. ${detail.event.opponent ?? "TBD"}`;
}

export function eventKicker(kind: EventKind, homeAway: HomeAway | null): string {
  if (kind === "practice") return "Practice · Event details";
  if (homeAway === "away") return "Away game · Event details";
  return "Home game · Event details";
}

export function durationLine(startTime: string, endTime: string): string {
  return timeRange(startTime, endTime);
}

export function historyLine(entry: HistoryEntry): string {
  const who = entry.actor.isMe ? "You" : entry.actor.name;
  switch (entry.action) {
    case "added":
      return `${who} added this event`;
    case "cancelled":
      return `${who} cancelled · ${reasonLabel(entry.reason ?? "other", entry.reasonText)}`;
    case "changed": {
      const fields = entry.changes.map((change) => change.field).join(", ");
      return fields ? `${who} changed ${fields}` : `${who} changed this event`;
    }
    default: {
      const exhaustive: never = entry.action;
      return exhaustive;
    }
  }
}

export function previewSentence(
  issue: PreviewIssue | null,
  count: number,
  firstDate: string | null,
  lastDate: string | null,
): string {
  if (issue) {
    switch (issue) {
      case "before_season_start":
        return "Pick a first date on or after the season start.";
      case "after_season_end":
        return "Pick an until date on or before the season end.";
      case "before_first":
        return "Pick an until date after the first date.";
      case "no_dates":
        return "None of those days fall between these dates.";
      case "too_many":
        return "That makes too many practices. Pick fewer days or an earlier until date.";
      case "past":
        return "Pick a date that hasn’t passed.";
      default: {
        const exhaustive: never = issue;
        return exhaustive;
      }
    }
  }
  if (count === 0) return "No practices in that range.";
  if (count === 1 && firstDate) return `1 practice on ${dayLabel(firstDate)}.`;
  if (firstDate && lastDate) {
    return `${count} practices from ${dayLabel(firstDate)} to ${dayLabel(lastDate)}.`;
  }
  return `${count} practices.`;
}

export function cancelReasonLabel(reason: CancelReason): string {
  switch (reason) {
    case "weather":
      return "Weather";
    case "lightning":
      return "Lightning";
    case "heat":
      return "Heat";
    case "field_closed":
      return "Field closed";
    case "other":
      return "Other";
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

export function fieldError(
  fields: Record<string, string> | undefined,
  field: string,
): string | null {
  const reason = fields?.[field];
  if (!reason) return null;
  if (reason === "required") return "This field is required.";
  if (reason === "before_start") return "End must be after the start.";
  if (reason === "after_start") return "Arrive by must be at or before the start.";
  if (reason === "past") return "Pick a date that hasn’t passed.";
  if (reason === "outside_season") return "Pick a date in this season.";
  return "Check this field and try again.";
}
