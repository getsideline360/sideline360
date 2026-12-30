import { type Where, where } from "@/features/schedules/routes";
import type { GuardianStack } from "@/features/schedules/scheduleApi";
import type { RoomContext } from "./lostAccess";
import { fromRoomHref, overRoomHref } from "./roomBelow";

/** The stack a parent's event sheet opens in, for a room in each place; null where that stack has none (Teams, admin): then it opens in Home. */
const SHEET_STACK: Record<RoomContext, GuardianStack | null> = {
  chat: "chat",
  home: "home",
  activity: "home",
  schedule: "schedule",
  family: "kids",
  manage: null,
  admin: null,
};

/**
 * Where a message's event card leads (035 A5, 036 A5): a parent's event sheet over the room, in the room's own stack; a coach's event page, which lives in
 * the Teams tab (038: so a room in the admin stack leads to another tab too). `otherTab`: the page is not on top of this room, so it does not say it is.
 */
export function nextTarget(
  /** `childId`: the parent's child whose event page opens; null for the team's staff. */
  e: { id: string; childId: string | null },
  teamId: string,
  context: RoomContext,
): { href: Where; otherTab: boolean } {
  if (e.childId === null) {
    const href = where.event({ kind: "teams", teamId }, e.id);
    return context === "manage"
      ? { href: overRoomHref(href), otherTab: false }
      : { href: fromRoomHref(href), otherTab: true };
  }
  const stack = SHEET_STACK[context];
  const href = where.event(
    { kind: "guardian", childId: e.childId, teamId, stack: stack ?? "home" },
    e.id,
  );
  return stack ? { href: overRoomHref(href), otherTab: false } : { href, otherTab: true };
}
