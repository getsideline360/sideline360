import { isApiError } from "@sm/api-client";
import type {
  DivisionCreateRequest,
  SeasonCreateRequest,
  SeasonDetail,
  SeasonUpdateRequest,
  SetSeasonQuestionsRequest,
  SetSeasonWaiverRequest,
} from "@sm/contracts";
import {
  type DivisionBasis,
  parseMoneyInput,
  type Sport,
  SWITCHED_ITEMS,
  type SwitchedItem,
  type WaiverKind,
} from "@sm/domain";

export type SeasonForm = {
  id: string;
  name: string;
  sport: Sport;
  startDate: string;
  endDate: string;
  ageAsOf: string;
  copyFromSeasonId: string | null;
  copyTeams: boolean;
};

export type DivisionForm = {
  id: string;
  name: string;
  basis: DivisionBasis;
  rangeFrom: number;
  rangeTo: number;
  weightLimitLb: number | null;
  placeLimit: number | null;
};

export type SetupFailure =
  | { kind: "conflict"; changedBy: string | null; changedAt: string | null; current?: SeasonDetail }
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "denied" }
  | { kind: "not-found" }
  | { kind: "sign-in" }
  | { kind: "error"; code: string };

export function seasonCreateBody(form: SeasonForm): SeasonCreateRequest {
  return {
    id: form.id,
    name: form.name.trim(),
    sport: form.sport,
    startDate: form.startDate,
    endDate: form.endDate,
    ageAsOf: form.ageAsOf,
    copyFromSeasonId: form.copyFromSeasonId,
    copyTeams: form.copyTeams,
  };
}

export function seasonUpdateBody(form: {
  expectedVersion: number;
  name: string;
  sport: Sport;
  startDate: string;
  endDate: string;
  ageAsOf: string;
}): SeasonUpdateRequest {
  return {
    expectedVersion: form.expectedVersion,
    name: form.name.trim(),
    sport: form.sport,
    startDate: form.startDate,
    endDate: form.endDate,
    ageAsOf: form.ageAsOf,
  };
}

export function divisionCreateBody(form: DivisionForm): DivisionCreateRequest {
  const body: DivisionCreateRequest = {
    id: form.id,
    name: form.name.trim(),
    basis: form.basis,
    rangeFrom: form.rangeFrom,
    rangeTo: form.rangeTo,
    weightLimitLb: form.weightLimitLb,
  };
  if (form.placeLimit !== null) body.placeLimit = form.placeLimit;
  return body;
}

export function questionsSaveBody(
  expectedVersion: number,
  items: readonly SwitchedItem[],
): SetSeasonQuestionsRequest {
  return {
    expectedVersion,
    items: SWITCHED_ITEMS.filter((item) => items.includes(item)),
  };
}

export function waiverSetBody(input: {
  kind: WaiverKind;
  expectedVersion: number;
  fileId: string;
  childSigns: boolean;
  amountCents: number | null;
}): SetSeasonWaiverRequest {
  return {
    expectedVersion: input.expectedVersion,
    fileId: input.fileId,
    childSigns: input.childSigns,
    amountCents: input.kind === "equipment" ? input.amountCents : null,
  };
}

export function feeAmountFromInput(text: string) {
  return parseMoneyInput(text);
}

export function feeInputFromCents(cents: number | null): string {
  if (cents === null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function mapSetupFailure(error: unknown): SetupFailure {
  if (isApiError(error, "unauthenticated") || (isApiError(error) && error.status === 401)) {
    return { kind: "sign-in" };
  }
  if (isApiError(error) && (error.status === 403 || error.status === 404)) {
    return { kind: "denied" };
  }
  if (isApiError(error) && (error.status === 410 || error.code === "gone")) {
    return { kind: "not-found" };
  }
  if (isApiError(error, "edit_conflict")) {
    const current = error.conflict?.current;
    return {
      kind: "conflict",
      changedBy: error.conflict?.changedBy?.name ?? null,
      changedAt: error.conflict?.changedAt ?? null,
      ...(current ? { current } : {}),
    };
  }
  if (isApiError(error, "validation_failed")) {
    return { kind: "validation", fields: error.fields ?? {} };
  }
  if (isApiError(error)) return { kind: "error", code: error.code };
  return { kind: "error", code: "internal" };
}

export function newId(): string {
  return crypto.randomUUID();
}
