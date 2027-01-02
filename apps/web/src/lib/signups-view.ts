import { isApiError } from "@sm/api-client";
import type {
  FeeStatus,
  PaymentRow,
  PrivateDetails,
  RegistrationDetail,
  RegistrationRow,
  SeasonRegistrationsResponse,
  SeasonSignaturesResponse,
  SeasonWaivers,
} from "@sm/contracts";

export const SIGNUPS_PAGE_SIZE = 10;

export type SignupChip = "all" | "waiver-missing" | "payment-issue";

export type SignupListRow = {
  id: string;
  firstName: string;
  lastName: string;
  guardianNames: string[];
  divisionName: string | null;
  needsDivision: boolean;
  payment: FeeStatus | null;
  waiverSigned: boolean;
  waiverRequired: boolean;
  statusKey: "complete" | "waiver-missing" | "payment-issue" | "needs-division";
  statusLabel: string;
};

export type SignupFailure =
  | { kind: "conflict" }
  | { kind: "denied" }
  | { kind: "not-found" }
  | { kind: "gone" }
  | { kind: "sign-in" }
  | { kind: "error"; code: string };

export function athleteName(row: { firstName: string; lastName: string }): string {
  return `${row.firstName} ${row.lastName}`.trim();
}

export function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
}

export function paymentLabel(status: FeeStatus | null): string {
  if (status === "paid") return "Paid in full";
  if (status === "refunded") return "Refunded";
  if (status === "unpaid") return "Unpaid";
  return "No fee";
}

export function moneyLabel(cents: number | null): string | null {
  if (cents === null) return null;
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

export function waiverLabel(signed: boolean, required: boolean): string {
  if (!required) return "None asked";
  return signed ? "Signed" : "Not signed";
}

export function flattenRegistrations(
  list: SeasonRegistrationsResponse,
): Array<RegistrationRow & { divisionName: string | null; needsDivision: boolean }> {
  const needs = list.needsDivision.map((row) => ({
    ...row,
    divisionName: null,
    needsDivision: true,
  }));
  const placed = list.divisions.flatMap((group) =>
    group.rows.map((row) => ({
      ...row,
      divisionName: group.division.name,
      needsDivision: false,
    })),
  );
  return [...needs, ...placed];
}

function papersComplete(
  registrationId: string,
  signatures: SeasonSignaturesResponse | null,
  requiredKinds: string[],
): boolean {
  if (requiredKinds.length === 0) return true;
  const signUp = signatures?.signUps.find((item) => item.registrationId === registrationId);
  if (!signUp) return false;
  return requiredKinds.every((kind) =>
    signUp.papers.some((paper) => paper.kind === kind && paper.answer !== undefined),
  );
}

export function signupStatus(input: {
  needsDivision: boolean;
  payment: FeeStatus | null;
  waiverSigned: boolean;
  waiverRequired: boolean;
}): { key: SignupListRow["statusKey"]; label: string } {
  if (input.needsDivision) return { key: "needs-division", label: "Needs a division" };
  if (input.waiverRequired && !input.waiverSigned) {
    return { key: "waiver-missing", label: "Waiver missing" };
  }
  if (input.payment === "unpaid" || input.payment === "refunded") {
    return { key: "payment-issue", label: "Payment issue" };
  }
  return { key: "complete", label: "Complete" };
}

export function buildSignupRows(input: {
  list: SeasonRegistrationsResponse;
  payments: PaymentRow[] | null;
  signatures: SeasonSignaturesResponse | null;
  waivers: SeasonWaivers | null;
}): SignupListRow[] {
  const requiredKinds = (input.waivers?.waivers ?? []).map((item) => item.kind);
  const waiverRequired = requiredKinds.length > 0;
  const paymentById = new Map(
    (input.payments ?? []).map((row) => [row.registrationId, row.status]),
  );
  return flattenRegistrations(input.list).map((row) => {
    const payment = paymentById.get(row.id) ?? null;
    const waiverSigned = papersComplete(row.id, input.signatures, requiredKinds);
    const status = signupStatus({
      needsDivision: row.needsDivision,
      payment,
      waiverSigned,
      waiverRequired,
    });
    return {
      id: row.id,
      firstName: row.child.firstName,
      lastName: row.child.lastName,
      guardianNames: row.guardianNames,
      divisionName: row.divisionName,
      needsDivision: row.needsDivision,
      payment,
      waiverSigned,
      waiverRequired,
      statusKey: status.key,
      statusLabel: status.label,
    };
  });
}

export function filterSignupRows(
  rows: SignupListRow[],
  chip: SignupChip,
  search: string,
): SignupListRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (chip === "waiver-missing" && !(row.waiverRequired && !row.waiverSigned)) return false;
    if (chip === "payment-issue" && row.payment !== "unpaid" && row.payment !== "refunded") {
      return false;
    }
    if (!q) return true;
    const hay = `${row.firstName} ${row.lastName} ${row.guardianNames.join(" ")}`.toLowerCase();
    return hay.includes(q);
  });
}

export function pageSignupRows(
  rows: SignupListRow[],
  page: number,
  pageSize = SIGNUPS_PAGE_SIZE,
): { pageRows: SignupListRow[]; page: number; pageCount: number; from: number; to: number } {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const start = (safePage - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);
  return {
    pageRows,
    page: safePage,
    pageCount,
    from: rows.length === 0 ? 0 : start + 1,
    to: start + pageRows.length,
  };
}

export function chipCounts(rows: SignupListRow[]): Record<SignupChip, number> {
  return {
    all: rows.length,
    "waiver-missing": rows.filter((row) => row.waiverRequired && !row.waiverSigned).length,
    "payment-issue": rows.filter((row) => row.payment === "unpaid" || row.payment === "refunded")
      .length,
  };
}

export function mapSignupFailure(error: unknown): SignupFailure {
  if (isApiError(error, "unauthenticated") || (isApiError(error) && error.status === 401)) {
    return { kind: "sign-in" };
  }
  if (isApiError(error) && (error.status === 403 || error.code === "not_admin")) {
    return { kind: "denied" };
  }
  if (isApiError(error) && error.status === 404) return { kind: "not-found" };
  if (isApiError(error) && (error.status === 410 || error.code === "gone")) {
    return { kind: "gone" };
  }
  if (isApiError(error, "edit_conflict") || (isApiError(error) && error.status === 409)) {
    return { kind: "conflict" };
  }
  if (isApiError(error)) return { kind: "error", code: error.code };
  return { kind: "error", code: "internal" };
}

export function canShowPrivateOpen(detail: RegistrationDetail | null): boolean {
  return Boolean(detail?.can.openPrivate);
}

export function formatAddress(address: NonNullable<PrivateDetails["address"]>): string {
  const line2 = address.line2 ? `, ${address.line2}` : "";
  return `${address.line1}${line2}, ${address.city}, ${address.state} ${address.zip}`;
}

export function healthLabel(health: PrivateDetails["health"]): string | null {
  if (!health) return null;
  if (health.nothing) return "Nothing to tell";
  return health.note;
}

export function insuranceLabel(insurance: PrivateDetails["insurance"]): string | null {
  if (!insurance) return null;
  return `${insurance.company} · ${insurance.policyNumber}`;
}

export function privateUnavailable(error: unknown): boolean {
  const mapped = mapSignupFailure(error);
  return mapped.kind === "gone" || mapped.kind === "not-found";
}

export function formatPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return e164;
}

export function submittedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
