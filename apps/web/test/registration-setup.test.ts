import { ApiError } from "@sm/api-client";
import { describe, expect, it } from "vitest";
import { REQUIRED_WAIVERS } from "../src/components/registration/labels";
import {
  divisionCreateBody,
  feeAmountFromInput,
  feeInputFromCents,
  mapSetupFailure,
  questionsSaveBody,
  seasonCreateBody,
  seasonUpdateBody,
  waiverSetBody,
} from "../src/lib/registration-setup";

const SEASON_ID = "11111111-1111-4111-8111-111111111111";
const DIVISION_ID = "22222222-2222-4222-8222-222222222222";
const FILE_ID = "33333333-3333-4333-8333-333333333333";

describe("season form mapping", () => {
  it("maps create fields onto SeasonCreateRequest without invented keys", () => {
    const body = seasonCreateBody({
      id: SEASON_ID,
      name: "  Fall Tackle  ",
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: "2027-08-01",
      copyFromSeasonId: null,
      copyTeams: false,
    });
    expect(body).toEqual({
      id: SEASON_ID,
      name: "Fall Tackle",
      sport: "tackle_football",
      startDate: "2027-08-03",
      endDate: "2027-11-14",
      ageAsOf: "2027-08-01",
      copyFromSeasonId: null,
      copyTeams: false,
    });
  });

  it("sends expectedVersion on season update and only changed fields", () => {
    expect(
      seasonUpdateBody({
        expectedVersion: 3,
        name: "Spring Flag",
        sport: "flag_football",
        startDate: "2028-02-01",
        endDate: "2028-05-01",
        ageAsOf: "2028-02-01",
      }),
    ).toEqual({
      expectedVersion: 3,
      name: "Spring Flag",
      sport: "flag_football",
      startDate: "2028-02-01",
      endDate: "2028-05-01",
      ageAsOf: "2028-02-01",
    });
  });
});

describe("division form mapping", () => {
  it("includes placeLimit when a cap is set and omits it when the cap is blank", () => {
    expect(
      divisionCreateBody({
        id: DIVISION_ID,
        name: "3rd-4th",
        basis: "grade",
        rangeFrom: 3,
        rangeTo: 4,
        weightLimitLb: null,
        placeLimit: 24,
      }),
    ).toMatchObject({ id: DIVISION_ID, placeLimit: 24, weightLimitLb: null });

    expect(
      divisionCreateBody({
        id: DIVISION_ID,
        name: "3rd-4th",
        basis: "grade",
        rangeFrom: 3,
        rangeTo: 4,
        weightLimitLb: 120,
        placeLimit: null,
      }).placeLimit,
    ).toBeUndefined();
  });
});

describe("questions and waiver mapping", () => {
  it("saves switched items with the version that was read", () => {
    expect(questionsSaveBody(0, ["school", "jersey"])).toEqual({
      expectedVersion: 0,
      items: ["school", "jersey"],
    });
  });

  it("assigns a waiver with childSigns and equipment amount only for equipment", () => {
    expect(
      waiverSetBody({
        kind: "concussion",
        expectedVersion: 0,
        fileId: FILE_ID,
        childSigns: true,
        amountCents: 25000,
      }),
    ).toEqual({
      expectedVersion: 0,
      fileId: FILE_ID,
      childSigns: true,
      amountCents: null,
    });

    expect(
      waiverSetBody({
        kind: "equipment",
        expectedVersion: 2,
        fileId: FILE_ID,
        childSigns: false,
        amountCents: 25000,
      }),
    ).toEqual({
      expectedVersion: 2,
      fileId: FILE_ID,
      childSigns: false,
      amountCents: 25000,
    });
  });
});

describe("fee cents conversion", () => {
  it("turns dollar text into integer cents and back", () => {
    expect(feeAmountFromInput("150")).toEqual({ ok: true, cents: 15000 });
    expect(feeAmountFromInput("$150.50")).toEqual({ ok: true, cents: 15050 });
    expect(feeAmountFromInput("")).toEqual({ ok: true, cents: null });
    expect(feeAmountFromInput("0.50")).toEqual({ ok: false });
    expect(feeInputFromCents(15000)).toBe("150");
    expect(feeInputFromCents(15050)).toBe("150.50");
    expect(feeInputFromCents(null)).toBe("");
  });
});

describe("API error mapping", () => {
  it("maps 409 edit_conflict and keeps expectedVersion handling data", () => {
    const error = new ApiError(409, "edit_conflict", undefined, null, {
      changedBy: { name: "Alex Admin", isMe: false },
      changedAt: "2027-01-01T12:00:00.000Z",
    });
    expect(mapSetupFailure(error)).toEqual({
      kind: "conflict",
      changedBy: "Alex Admin",
      changedAt: "2027-01-01T12:00:00.000Z",
    });
  });

  it("maps 422 validation_failed field errors", () => {
    const error = new ApiError(422, "validation_failed", { amountCents: "out_of_range" });
    expect(mapSetupFailure(error)).toEqual({
      kind: "validation",
      fields: { amountCents: "out_of_range" },
    });
  });

  it("maps missing permission and unknown club as denied", () => {
    expect(mapSetupFailure(new ApiError(404, "not_found"))).toEqual({ kind: "denied" });
    expect(mapSetupFailure(new ApiError(403, "not_admin"))).toEqual({ kind: "denied" });
  });

  it("maps 410 gone as not found", () => {
    expect(mapSetupFailure(new ApiError(410, "gone"))).toEqual({ kind: "not-found" });
  });
});

describe("waiver badges", () => {
  it("marks every waiver except photo as required", () => {
    expect([...REQUIRED_WAIVERS].sort()).toEqual([
      "concussion",
      "conduct",
      "equipment",
      "liability",
      "volunteer",
    ]);
    expect(REQUIRED_WAIVERS.has("photo")).toBe(false);
  });
});
