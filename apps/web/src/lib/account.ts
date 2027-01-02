import { isApiError, NetworkError } from "@sm/api-client";
import type { MeResponse, NoticeItem, NoticeTarget, UpdateMeRequest } from "@sm/contracts";
import { Name, PhoneE164 } from "@sm/contracts";

export const SUPPORT_EMAIL = "support@getsideline360.com";
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

export type AccountPage = "profile" | "notifications" | "help";

export type ProfileView = {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  phoneDisplay: string;
  roleLabel: string;
};

export type ProfileDraft = {
  firstName: string;
  lastName: string;
  phone: string;
};

export type ProfileFieldErrors = {
  firstName?: string;
  lastName?: string;
  phone?: string;
};

export type NoticeRow = {
  id: string;
  kind: string;
  sentence: string;
  when: string;
  unread: boolean;
  urgent: boolean;
  href: string | null;
};

export type AccountFailure = "sign-in" | "denied" | "conflict" | "invalid" | "error";

const US_PHONE = /^\+1(\d{3})(\d{3})(\d{4})$/;

/** A stored E.164 US/Canada number shown the way people type it. Others stay as stored. */
export function formatPhoneForDisplay(e164: string): string {
  const match = US_PHONE.exec(e164);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : e164;
}

/** Normalise typed input to E.164. US numbers may omit +1. */
export function normalizePhoneInput(input: string): string | null {
  const trimmed = input.trim();
  if (PhoneE164.safeParse(trimmed).success) return trimmed;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export function profileViewFromMe(me: MeResponse, roleLabel = "Org Admin"): ProfileView | null {
  if (!me.profile) return null;
  const firstName = me.profile.firstName;
  const lastName = me.profile.lastName;
  return {
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    email: me.email,
    phone: me.profile.phone,
    phoneDisplay: formatPhoneForDisplay(me.profile.phone),
    roleLabel,
  };
}

export function draftFromView(view: ProfileView): ProfileDraft {
  return {
    firstName: view.firstName,
    lastName: view.lastName,
    phone: view.phoneDisplay,
  };
}

export function validateProfileDraft(draft: ProfileDraft):
  | {
      ok: true;
      body: UpdateMeRequest;
    }
  | {
      ok: false;
      errors: ProfileFieldErrors;
    } {
  const errors: ProfileFieldErrors = {};
  const first = Name.safeParse(draft.firstName);
  const last = Name.safeParse(draft.lastName);
  const phone = normalizePhoneInput(draft.phone);
  if (!first.success) errors.firstName = "Enter a first name.";
  if (!last.success) errors.lastName = "Enter a last name.";
  if (!phone) errors.phone = "Enter a mobile phone number.";
  if (!first.success || !last.success || !phone) return { ok: false, errors };
  return {
    ok: true,
    body: { firstName: first.data, lastName: last.data, phone },
  };
}

export function mapAccountFailure(error: unknown): AccountFailure {
  if (isApiError(error, "unauthenticated") || (isApiError(error) && error.status === 401)) {
    return "sign-in";
  }
  if (isApiError(error) && (error.status === 403 || error.status === 404)) {
    return "denied";
  }
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return "conflict";
  }
  if (isApiError(error) && (error.status === 400 || error.status === 422)) {
    return "invalid";
  }
  if (error instanceof NetworkError) return "error";
  return "error";
}

export function fieldErrorsFromApi(error: unknown): ProfileFieldErrors {
  if (!isApiError(error) || !error.fields) return {};
  const errors: ProfileFieldErrors = {};
  if (error.fields.firstName) errors.firstName = error.fields.firstName;
  if (error.fields.lastName) errors.lastName = error.fields.lastName;
  if (error.fields.phone) errors.phone = error.fields.phone;
  return errors;
}

/** Built admin-portal screens only. Child targets never open here. */
export function noticeHref(target: NoticeTarget, orgId: string): string | null {
  switch (target.type) {
    case "admin_org":
      return target.organizationId === orgId ? `/orgs/${orgId}/overview` : null;
    case "child":
    case "child_event":
    case "child_schedule":
    case "my_team":
    case "my_teams":
    case "team_event":
    case "team_schedule":
    case "chat_report":
    case "none":
      return null;
    default: {
      const exhaustive: never = target;
      return exhaustive;
    }
  }
}

export function noticeWhen(iso: string, now = Date.now()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const delta = now - date.getTime();
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return date.toLocaleDateString();
}

export function noticeIcon(kind: string): string {
  if (kind.includes("registration")) return "registrations";
  if (kind.includes("staff") || kind.includes("coach")) return "coaches";
  if (kind.includes("admin")) return "org";
  if (kind.includes("schedule") || kind.includes("event")) return "schedules";
  return "bell";
}

export function filterNotices<T extends { unread: boolean }>(
  items: readonly T[],
  filter: "all" | "unread",
): T[] {
  return filter === "unread" ? items.filter((item) => item.unread) : [...items];
}

/** The notices API has no unread total. Count loaded rows, and say so while more pages remain. */
export function unreadFilterLabel(loadedUnread: number, complete: boolean): string {
  return complete ? `Unread · ${loadedUnread}` : `${loadedUnread} unread loaded`;
}

export const MARK_ALL_READ_CONCURRENCY = 5;
export const MARK_ALL_PARTIAL_FAILURE = "Some notifications couldn't be marked read. Try again.";

export async function markNoticesReadLimited(
  ids: readonly string[],
  mark: (id: string) => Promise<void>,
  concurrency = MARK_ALL_READ_CONCURRENCY,
): Promise<{ succeeded: number; failed: number }> {
  let succeeded = 0;
  let failed = 0;
  let next = 0;

  async function worker() {
    while (next < ids.length) {
      const index = next;
      next += 1;
      const id = ids[index];
      if (!id) continue;
      try {
        await mark(id);
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
  }

  const workers = Math.min(Math.max(concurrency, 1), Math.max(ids.length, 1));
  await Promise.all(Array.from({ length: ids.length === 0 ? 0 : workers }, () => worker()));
  return { succeeded, failed };
}

export function noticeRows(
  items: readonly NoticeItem[],
  orgId: string,
  sentence: (item: NoticeItem) => string,
  now = Date.now(),
): NoticeRow[] {
  return items.map((item) => ({
    id: item.id,
    kind: item.kind,
    sentence: sentence(item),
    when: noticeWhen(item.createdAt, now),
    unread: item.readAt === null,
    urgent: item.urgent === true,
    href: noticeHref(item.target, orgId),
  }));
}
