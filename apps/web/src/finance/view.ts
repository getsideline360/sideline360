import { isApiError, NetworkError } from "@sm/api-client";
import type {
  FeeStatus,
  PaymentHistoryItem,
  PaymentRow,
  RegistrationPayment,
  SeasonPayments,
} from "@sm/contracts";
import { feeStatusLabel, formatMoney, formatShortDate } from "@sm/domain";

export const PAGE_SIZE = 10;

export type StatusFilter = "all" | FeeStatus;

export type PaymentListItem = {
  registrationId: string;
  playerName: string;
  divisionLabel: string;
  detail: string;
  status: FeeStatus;
  statusLabel: string;
  dateLabel: string;
  registrationNote: string | null;
};

export type SummaryCard = {
  key: "paid" | "unpaid" | "refunded";
  label: string;
  count: number;
  amountLabel: string;
};

export type HistoryLine = {
  title: string;
  detail: string | null;
};

export function playerName(child: { firstName: string; lastName: string }): string {
  return `${child.firstName} ${child.lastName}`.trim();
}

export function playerInitials(child: { firstName: string; lastName: string }): string {
  const first = child.firstName.trim()[0] ?? "";
  const last = child.lastName.trim()[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function divisionLabel(divisionName: string | null): string {
  return divisionName ?? "Needs a division";
}

export function registrationNote(status: PaymentRow["registrationStatus"]): string | null {
  if (status === "withdrawn") return "Withdrawn";
  if (status === "removed") return "Removed";
  return null;
}

export function paidViaLabel(via: PaymentRow["paidVia"]): string | null {
  if (via === "card") return "Card";
  if (via === "cash") return "Cash";
  if (via === "cheque") return "Cheque";
  return null;
}

/** Display-only: integer cents from the API to a currency string. No sums or fee math. */
export function displayCents(cents: number): string {
  return formatMoney(cents);
}

export function rowDateLabel(row: PaymentRow): string {
  if (row.status === "paid" && row.paidOn) return formatShortDate(row.paidOn);
  if (row.status === "refunded" && row.refundedOn) return formatShortDate(row.refundedOn);
  return formatShortDate(row.registeredOn);
}

export function rowDetail(row: PaymentRow): string {
  const parts = [divisionLabel(row.divisionName)];
  const ended = registrationNote(row.registrationStatus);
  if (ended) parts.push(ended);
  if (row.status === "paid") {
    const via = paidViaLabel(row.paidVia);
    if (via && row.paidOn) parts.push(`${via} · ${formatShortDate(row.paidOn)}`);
  } else if (row.status === "refunded" && row.refundedOn) {
    parts.push(`Refunded · ${formatShortDate(row.refundedOn)}`);
  } else {
    parts.push(`Registered ${formatShortDate(row.registeredOn)}`);
  }
  return parts.join(" · ");
}

export function toListItem(row: PaymentRow): PaymentListItem {
  return {
    registrationId: row.registrationId,
    playerName: playerName(row.child),
    divisionLabel: divisionLabel(row.divisionName),
    detail: rowDetail(row),
    status: row.status,
    statusLabel: feeStatusLabel(row.status),
    dateLabel: rowDateLabel(row),
    registrationNote: registrationNote(row.registrationStatus),
  };
}

export function summaryCards(summary: SeasonPayments["summary"]): SummaryCard[] {
  return [
    {
      key: "paid",
      label: "Paid",
      count: summary.paid.count,
      amountLabel: displayCents(summary.paid.totalCents),
    },
    {
      key: "unpaid",
      label: "Unpaid",
      count: summary.unpaid.count,
      amountLabel: displayCents(summary.unpaid.owedCents),
    },
    {
      key: "refunded",
      label: "Refunded",
      count: summary.refunded.count,
      amountLabel: displayCents(summary.refunded.totalCents),
    },
  ];
}

export function matchesSearch(row: PaymentRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const name = playerName(row.child).toLowerCase();
  const status = feeStatusLabel(row.status).toLowerCase();
  const division = divisionLabel(row.divisionName).toLowerCase();
  return name.includes(q) || status.includes(q) || division.includes(q);
}

export function filterRows(
  rows: readonly PaymentRow[],
  status: StatusFilter,
  query: string,
): PaymentRow[] {
  return rows.filter(
    (row) => (status === "all" || row.status === status) && matchesSearch(row, query),
  );
}

export function pageCount(total: number, size = PAGE_SIZE): number {
  if (total <= 0) return 1;
  return Math.ceil(total / size);
}

export function pageSlice<T>(rows: readonly T[], page: number, size = PAGE_SIZE): T[] {
  const start = Math.max(0, (page - 1) * size);
  return rows.slice(start, start + size);
}

export function historyLines(item: PaymentHistoryItem): HistoryLine {
  switch (item.kind) {
    case "card":
      return {
        title: `Card payment ${displayCents(item.amountCents)}`,
        detail: formatShortDate(item.on),
      };
    case "refund":
      return {
        title: `Refund ${displayCents(item.amountCents)}`,
        detail: formatShortDate(item.on),
      };
    case "mark": {
      const method = item.method === "cash" ? "Cash" : "Cheque";
      const undone = item.undone
        ? `Undone by ${item.undone.by} · ${formatShortDate(item.undone.on)}`
        : null;
      const note = item.note;
      return {
        title: `Marked paid (${method}) by ${item.by}`,
        detail: [formatShortDate(item.on), note, undone].filter(Boolean).join(" · ") || null,
      };
    }
    default: {
      const _never: never = item;
      return _never;
    }
  }
}

export function paymentStatusLabel(status: RegistrationPayment["status"]): string {
  if (status === null) return "No fee";
  return feeStatusLabel(status);
}

/** Display fields from the original payment, not a later refund. Amounts are formatted, never summed. */
export function latestPaymentFacts(payment: RegistrationPayment): {
  method: string | null;
  dateLabel: string | null;
  amountLabel: string | null;
} {
  const item = payment.history.find(
    (entry): entry is Extract<PaymentHistoryItem, { kind: "card" | "mark" }> =>
      entry.kind === "card" || (entry.kind === "mark" && entry.undone === null),
  );
  if (!item) return { method: null, dateLabel: null, amountLabel: null };
  switch (item.kind) {
    case "card":
      return {
        method: "Card",
        dateLabel: formatShortDate(item.on),
        amountLabel: displayCents(item.amountCents),
      };
    case "mark":
      return {
        method: item.method === "cash" ? "Cash" : "Cheque",
        dateLabel: formatShortDate(item.on),
        amountLabel: null,
      };
    default: {
      const _never: never = item;
      return _never;
    }
  }
}

export type FinanceFailure = "denied" | "missing" | "conflict" | "network" | "error";

export function mapFinanceFailure(
  error: unknown,
  scope: "list" | "detail" = "detail",
): FinanceFailure {
  if (error instanceof NetworkError) return "network";
  if (isApiError(error) && error.status === 403) return "denied";
  if (isApiError(error, "not_found") || (isApiError(error) && error.status === 404)) {
    return scope === "list" ? "denied" : "missing";
  }
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return "conflict";
  }
  return "error";
}

export const ALREADY_MARKED_COPY = "This payment was already marked. Showing the latest.";
export const ALREADY_UNDONE_COPY = "This mark was already undone. Showing the latest.";

export function isAlreadyMarkedError(error: unknown): boolean {
  return isApiError(error, "fee_already_paid") || isApiError(error, "fee_already_marked");
}

export function isAlreadyUndoneError(error: unknown): boolean {
  return isApiError(error, "gone") || (isApiError(error) && error.status === 410);
}

export function actionErrorCopy(error: unknown, action: "mark" | "undo" = "mark"): string {
  if (action === "mark" && isAlreadyMarkedError(error)) return ALREADY_MARKED_COPY;
  if (action === "undo" && isAlreadyUndoneError(error)) return ALREADY_UNDONE_COPY;
  if (isApiError(error)) return "The request failed. Try again.";
  if (error instanceof NetworkError) return "Check your connection and try again.";
  return "The request failed. Try again.";
}

export function failureCopy(kind: FinanceFailure): { title: string; detail: string } {
  switch (kind) {
    case "denied":
      return {
        title: "You don't have access to Finances & Payouts",
        detail: "Finances & Payouts is for Org Admins only.",
      };
    case "missing":
      return {
        title: "Transaction not found",
        detail: "This payment isn't in this season.",
      };
    case "conflict":
      return {
        title: "This payment changed",
        detail: "Reload and try again.",
      };
    case "network":
      return {
        title: "Couldn't load finances",
        detail: "Check your connection and try again.",
      };
    case "error":
      return {
        title: "Couldn't load finances",
        detail: "The request failed. Try again.",
      };
    default: {
      const _never: never = kind;
      return _never;
    }
  }
}
