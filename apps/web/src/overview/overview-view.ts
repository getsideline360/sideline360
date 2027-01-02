import type {
  OrgActivityItem,
  OrgDetail,
  SeasonDetail,
  SeasonPayments,
  SeasonRegistrationsResponse,
  SeasonSchedule,
  SeasonScheduleSummary,
} from "@sm/contracts";
import { overviewActivityLine } from "./overview-activity";

export type OverviewKpis = {
  registeredAthletes: number;
  needsDivision: number;
  noTeam: number;
  paid: number;
  unpaid: number;
  refunded: number;
};

export type OverviewRegistration = {
  state: "not_opened" | "open" | "closed";
  closeDate: string | null;
  registeredCount: number;
};

export type OverviewEvent = {
  id: string;
  date: string;
  startTime: string;
  title: string;
  detail: string;
  cancelled: boolean;
  pill: string;
};

export type OverviewActivity = {
  id: string;
  at: string;
  line: string;
};

export type OverviewStaff = {
  teamsWithout: number;
  teamCount: number;
  seasonName: string | null;
};

export type OverviewView = {
  kpis: OverviewKpis;
  registration: OverviewRegistration | null;
  scheduleSummary: { toCome: number; cancelledToCome: number };
  events: OverviewEvent[];
  activity: OverviewActivity[];
  staff: OverviewStaff | null;
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function dateTileParts(iso: string): { month: string; day: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return { month: "", day: iso };
  const month = MONTHS[Number(match[2]) - 1] ?? "";
  return { month, day: String(Number(match[3])) };
}

const CLOSE_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function closeDateLabel(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const month = CLOSE_MONTHS[Number(match[2]) - 1] ?? "";
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

export function noTeamDetail(count: number): string {
  return count === 1 ? "1 has no team" : `${count} have no team`;
}

export function eventTitle(row: SeasonSchedule["items"][number]): string {
  if (row.kind === "game") {
    const opponent = row.opponent?.trim();
    if (opponent) {
      const side = row.homeAway === "away" ? "at" : "vs.";
      return `${row.team.name} ${side} ${opponent}`;
    }
    return `${row.team.name} game`;
  }
  return `${row.team.name} practice`;
}

export function eventDetail(row: SeasonSchedule["items"][number]): string {
  const bits = [row.location, row.division.name].filter((part) => part.trim().length > 0);
  return bits.join(" · ");
}

export function clockLabel(hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return hhmm;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

export function eventPill(row: SeasonSchedule["items"][number]): string {
  if (row.cancelled !== null) return "Cancelled";
  if (row.kind === "game") return row.homeAway === "away" ? "Away" : "Home";
  return "Practice";
}

export function registrationLabel(state: OverviewRegistration["state"]): string {
  switch (state) {
    case "not_opened":
      return "Not opened";
    case "open":
      return "Open";
    case "closed":
      return "Closed";
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

export function mapOverviewView(input: {
  org: OrgDetail;
  season: SeasonDetail;
  registrations: SeasonRegistrationsResponse;
  payments: SeasonPayments;
  schedule: SeasonSchedule;
  scheduleSummary: SeasonScheduleSummary;
  activity: readonly OrgActivityItem[];
}): OverviewView {
  const registration = input.season.registration;
  return {
    kpis: {
      registeredAthletes: input.registrations.total,
      needsDivision: registration?.needsDivisionCount ?? 0,
      noTeam: input.registrations.noTeamTotal,
      paid: input.payments.summary.paid.count,
      unpaid: input.payments.summary.unpaid.count,
      refunded: input.payments.summary.refunded.count,
    },
    registration: registration
      ? {
          state: registration.state,
          closeDate: registration.closeDate,
          registeredCount: registration.registeredCount,
        }
      : null,
    scheduleSummary: {
      toCome: input.scheduleSummary.toCome,
      cancelledToCome: input.scheduleSummary.cancelledToCome,
    },
    events: input.schedule.items.slice(0, 5).map((row) => ({
      id: row.id,
      date: row.date,
      startTime: clockLabel(row.startTime),
      title: eventTitle(row),
      detail: eventDetail(row),
      cancelled: row.cancelled !== null,
      pill: eventPill(row),
    })),
    activity: input.activity.slice(0, 8).map((item) => ({
      id: item.id,
      at: item.at,
      line: overviewActivityLine(item),
    })),
    staff: input.org.staff
      ? {
          teamsWithout: input.org.staff.teamsWithout,
          teamCount: input.org.staff.teamCount,
          seasonName: input.org.staff.seasonName,
        }
      : null,
  };
}
