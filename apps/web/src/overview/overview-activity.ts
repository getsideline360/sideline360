import type { OrgActivityActor, OrgActivityItem, OrgAuditAction } from "@sm/contracts";

function actorName(actor: OrgActivityActor): string {
  switch (actor.kind) {
    case "adult":
      return actor.isMe ? "You" : actor.name;
    case "operator":
      return "The Sports app team";
    case "system":
      return "The system";
    case "elsewhere":
      return "An admin of another organization";
    default: {
      const exhaustive: never = actor;
      return exhaustive;
    }
  }
}

function seasonName(item: OrgActivityItem): string {
  return item.season?.name ?? "a season";
}

function divisionName(item: OrgActivityItem): string {
  return item.division?.name ?? item.registration?.divisionName ?? "a division";
}

function teamName(item: OrgActivityItem): string {
  return item.team?.name ?? item.registration?.teamName ?? item.schedule?.teamName ?? "a team";
}

/** Action line for Overview. Names the action; never a child's details. */
export function overviewActivityLine(item: OrgActivityItem): string {
  const actor = actorName(item.actor);
  const action: OrgAuditAction = item.action;
  switch (action) {
    case "league.created":
      return `${actor} created the league`;
    case "league.renamed":
      return `${actor} renamed the league`;
    case "org.created":
      return `${actor} created the club`;
    case "org.renamed":
      return `${actor} renamed the club`;
    case "org.sent_again":
      return `${actor} sent the club again for our check`;
    case "org.approved":
      return `${actor} approved the club`;
    case "org.declined":
      return `${actor} declined the club`;
    case "org.listing_changed":
      return `${actor} changed the club listing`;
    case "org.league_changed":
      return `${actor} changed the club's league`;
    case "admin_invite.created":
      return `${actor} invited an admin`;
    case "admin_invite.link_reissued":
      return `${actor} shared an admin invite link again`;
    case "admin_invite.revoked":
      return `${actor} cancelled an admin invite`;
    case "admin_invite.declined":
      return `${actor} declined an admin invite`;
    case "admin_invite.closed_already_on_team":
      return `${actor} opened an invite and was already on the team`;
    case "admin_invite.accepted":
      return `${actor} accepted an admin invite`;
    case "admin_invite.accepted_direct":
      return `${actor} joined as an admin`;
    case "admin_invite.closed_already_admin":
      return `${actor} opened an admin invite and was already an admin`;
    case "admin_invite.confirmed":
      return "A new admin joined";
    case "admin_invite.rejected":
      return `${actor} declined to add an admin`;
    case "admin.removed":
      return `${actor} removed an admin`;
    case "admin.left":
      return `${actor} stopped being an admin`;
    case "admin.restored":
      return `${actor} restored an admin`;
    case "admin.mfa_enrolled":
      return `${actor} set up a second sign-in step`;
    case "admin.mfa_reset":
      return `${actor} reset a second sign-in step`;
    case "admin.mfa_locked_out":
      return `${actor} was locked out of Admin after too many wrong tries`;
    case "season.created":
      return `${actor} created ${seasonName(item)}`;
    case "season.updated":
      return `${actor} updated ${seasonName(item)}`;
    case "season.archived":
      return `${actor} archived ${seasonName(item)}`;
    case "season.restored":
      return `${actor} restored ${seasonName(item)}`;
    case "season.deleted":
      return `${actor} deleted ${seasonName(item)}`;
    case "division.added":
      return `${actor} added ${divisionName(item)} to ${seasonName(item)}`;
    case "division.updated":
      return `${actor} updated ${divisionName(item)}`;
    case "division.removed":
      return `${actor} removed ${divisionName(item)} from ${seasonName(item)}`;
    case "team.added":
      return `${actor} added ${teamName(item)}`;
    case "team.updated":
      return `${actor} updated ${teamName(item)}`;
    case "team.archived":
      return `${actor} archived ${teamName(item)}`;
    case "team.restored":
      return `${actor} restored ${teamName(item)}`;
    case "team.deleted":
      return `${actor} deleted ${teamName(item)}`;
    case "staff.assigned":
      return `${actor} assigned a staff member`;
    case "staff.position_changed":
      return `${actor} changed a staff position`;
    case "staff.unassigned":
      return `${actor} unassigned a staff member`;
    case "staff.stepped_down":
      return `${actor} stepped down from a staff role`;
    case "staff.removed":
      return `${actor} removed a staff member`;
    case "staff.role_removed":
      return `${actor} removed a staff role`;
    case "registration_window.opened":
      return `${actor} opened registration for ${seasonName(item)}`;
    case "registration_window.closed":
      return `${actor} closed registration for ${seasonName(item)}`;
    case "registration_window.close_date_changed":
      return `${actor} changed the registration close date for ${seasonName(item)}`;
    case "registration.created":
      return `${actor} recorded a sign-up for ${seasonName(item)}`;
    case "registration.withdrawn":
      return `${actor} withdrew a sign-up from ${seasonName(item)}`;
    case "registration.placed":
      return `${actor} placed a sign-up in ${divisionName(item)}`;
    case "registration.moved":
      return `${actor} moved a sign-up to ${divisionName(item)}`;
    case "registration.removed":
      return `${actor} removed a sign-up from ${seasonName(item)}`;
    case "registration.team_put_on":
      return `${actor} put a sign-up on ${teamName(item)}`;
    case "registration.team_moved":
      return `${actor} moved a sign-up to ${teamName(item)}`;
    case "registration.team_taken_off":
      return `${actor} took a sign-up off ${teamName(item)}`;
    case "season.questions_changed":
      return `${actor} changed the sign-up questions for ${seasonName(item)}`;
    case "registration.emergency_sent":
      return `${actor} downloaded emergency details`;
    case "registration.emergency_opened":
      return `${actor} opened emergency details`;
    case "registration.private_opened":
      return `${actor} opened private details`;
    case "registration.waitlist_joined":
      return `${actor} added a sign-up to the waitlist`;
    case "registration.waitlist_left":
      return `${actor} took a sign-up off the waitlist`;
    case "registration.waitlist_offered":
      return `${actor} offered a waitlist place`;
    case "registration.waitlist_offer_taken_back":
      return `${actor} took back a waitlist offer`;
    case "registration.waitlist_removed":
      return `${actor} removed a sign-up from the waitlist`;
    case "season.waitlist_changed":
      return `${actor} changed the waitlist settings for ${seasonName(item)}`;
    case "season.waivers_changed":
      return `${actor} changed the waivers for ${seasonName(item)}`;
    case "registration.waivers_signed":
      return `${actor} completed waivers for a sign-up`;
    case "registration.waiver_opened":
      return `${actor} opened a signed waiver`;
    case "registration.address_hidden":
      return `${actor} hid an address from a guardian`;
    case "registration.address_shown":
      return `${actor} stopped hiding an address from a guardian`;
    case "team_event.added":
      return `${actor} added a schedule event for ${teamName(item)}`;
    case "team_event.changed":
      return `${actor} changed a schedule event for ${teamName(item)}`;
    case "team_event.cancelled":
      return `${actor} cancelled a schedule event for ${teamName(item)}`;
    case "team_event.deleted":
      return `${actor} deleted a schedule event for ${teamName(item)}`;
    case "fee.amount_changed":
      return `${actor} changed the ${seasonName(item)} fee`;
    case "fee.stripe_connected":
      return `${actor} connected the club to Stripe`;
    case "fee.marked_paid":
      return `${actor} marked a fee paid`;
    case "fee.mark_undone":
      return `${actor} undid a paid mark`;
    case "fee.card_paid":
      return "A card payment was recorded";
    case "fee.card_refunded":
      return "A card refund was recorded";
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
