import { readFileSync } from "node:fs";
import { ApiError } from "@sm/api-client";
import type { SeasonRegistrationsResponse } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  buildSignupRows,
  canShowPrivateOpen,
  chipCounts,
  filterSignupRows,
  healthLabel,
  mapSignupFailure,
  pageSignupRows,
  paymentLabel,
  privateUnavailable,
  signupStatus,
} from "../src/lib/signups-view";

const REG_A = "11111111-1111-4111-8111-111111111111";
const REG_B = "22222222-2222-4222-8222-222222222222";
const DIV = "33333333-3333-4333-8333-333333333333";

const list: SeasonRegistrationsResponse = {
  season: { id: "44444444-4444-4444-8444-444444444444", name: "Fall", ageAsOf: "2027-08-01" },
  orgName: "Oakridge Youth",
  needsDivision: [
    {
      id: REG_A,
      child: { firstName: "Mia", lastName: "Castillo" },
      grade: "3",
      guardianNames: ["Rosa Castillo"],
      registeredAt: "2027-03-01T12:00:00.000Z",
      outsideRange: false,
      team: null,
    },
  ],
  divisions: [
    {
      division: {
        id: DIV,
        name: "3rd–4th",
        basis: "grade",
        rangeFrom: 3,
        rangeTo: 4,
        weightLimitLb: null,
      },
      rows: [
        {
          id: REG_B,
          child: { firstName: "Leo", lastName: "Ortega" },
          grade: "3",
          guardianNames: ["Priya Ortega"],
          registeredAt: "2027-03-02T12:00:00.000Z",
          outsideRange: false,
          team: { id: "55555555-5555-4555-8555-555555555555", name: "Hawks" },
        },
      ],
      noTeamCount: 0,
    },
  ],
  total: 2,
  noTeamTotal: 1,
};

describe("sign-up list mapping", () => {
  it("joins payment and waiver status onto each row", () => {
    const rows = buildSignupRows({
      list,
      payments: [
        {
          registrationId: REG_A,
          child: { firstName: "Mia", lastName: "Castillo" },
          divisionName: null,
          registrationStatus: "active",
          registeredOn: "2027-03-01",
          status: "unpaid",
          paidVia: null,
          paidOn: null,
          refundedOn: null,
          payBy: null,
        },
        {
          registrationId: REG_B,
          child: { firstName: "Leo", lastName: "Ortega" },
          divisionName: "3rd–4th",
          registrationStatus: "active",
          registeredOn: "2027-03-02",
          status: "paid",
          paidVia: "card",
          paidOn: "2027-03-02",
          refundedOn: null,
          payBy: null,
        },
      ],
      signatures: {
        signUps: [
          {
            registrationId: REG_B,
            childName: "Leo Ortega",
            status: "active",
            papers: [
              {
                kind: "concussion",
                answer: "signed",
                childSigned: null,
                current: true,
                signedAt: "2027-03-02T12:00:00.000Z",
              },
            ],
          },
        ],
      },
      waivers: {
        seasonName: "Fall",
        waivers: [
          {
            kind: "concussion",
            fileId: "66666666-6666-4666-8666-666666666666",
            name: "Concussion",
            byteSize: 12,
            childSigns: false,
            amountCents: null,
            version: 1,
            updatedAt: "2027-03-01T12:00:00.000Z",
          },
        ],
      },
    });
    expect(rows.find((row) => row.id === REG_A)?.statusKey).toBe("needs-division");
    expect(rows.find((row) => row.id === REG_B)?.statusKey).toBe("complete");
    expect(paymentLabel("paid")).toBe("Paid in full");
  });

  it("filters by chip and search, then pages the result", () => {
    const rows = buildSignupRows({
      list,
      payments: [
        {
          registrationId: REG_A,
          child: { firstName: "Mia", lastName: "Castillo" },
          divisionName: null,
          registrationStatus: "active",
          registeredOn: "2027-03-01",
          status: "refunded",
          paidVia: null,
          paidOn: null,
          refundedOn: "2027-03-03",
          payBy: null,
        },
      ],
      signatures: { signUps: [] },
      waivers: {
        seasonName: "Fall",
        waivers: [
          {
            kind: "photo",
            fileId: "66666666-6666-4666-8666-666666666666",
            name: "Photo",
            byteSize: 12,
            childSigns: false,
            amountCents: null,
            version: 1,
            updatedAt: "2027-03-01T12:00:00.000Z",
          },
        ],
      },
    });
    expect(chipCounts(rows)["payment-issue"]).toBe(1);
    expect(filterSignupRows(rows, "waiver-missing", "").map((row) => row.id)).toEqual([
      REG_A,
      REG_B,
    ]);
    expect(filterSignupRows(rows, "all", "priya").map((row) => row.id)).toEqual([REG_B]);
    const paged = pageSignupRows(filterSignupRows(rows, "all", ""), 1, 1);
    expect(paged.pageRows).toHaveLength(1);
    expect(paged.to).toBe(1);
  });
});

describe("sign-up status and errors", () => {
  it("prefers needs-division, then waiver, then payment", () => {
    expect(
      signupStatus({
        needsDivision: true,
        payment: "unpaid",
        waiverSigned: false,
        waiverRequired: true,
      }).key,
    ).toBe("needs-division");
    expect(
      signupStatus({
        needsDivision: false,
        payment: "paid",
        waiverSigned: false,
        waiverRequired: true,
      }).key,
    ).toBe("waiver-missing");
    expect(
      signupStatus({
        needsDivision: false,
        payment: "unpaid",
        waiverSigned: true,
        waiverRequired: true,
      }).key,
    ).toBe("payment-issue");
  });

  it("maps conflict, missing, gone and network failures", () => {
    expect(mapSignupFailure(new ApiError(409, "edit_conflict")).kind).toBe("conflict");
    expect(mapSignupFailure(new ApiError(404, "not_found")).kind).toBe("not-found");
    expect(mapSignupFailure(new ApiError(410, "gone")).kind).toBe("gone");
    expect(mapSignupFailure(new ApiError(403, "not_admin")).kind).toBe("denied");
    expect(mapSignupFailure(new Error("offline")).kind).toBe("error");
    expect(privateUnavailable(new ApiError(410, "gone"))).toBe(true);
  });

  it("does not treat missing health as medically clear", () => {
    expect(healthLabel(null)).toBeNull();
    expect(healthLabel({ nothing: true, note: null })).toBe("Nothing to tell");
  });

  it("shows the open action only when the detail allows it", () => {
    expect(canShowPrivateOpen(null)).toBe(false);
    expect(
      canShowPrivateOpen({
        can: { openPrivate: false },
      } as never),
    ).toBe(false);
    expect(
      canShowPrivateOpen({
        can: { openPrivate: true },
      } as never),
    ).toBe(true);
  });

  it("loads private details only through the audited POST helper", () => {
    const api = readFileSync(new URL("../src/lib/signups-api.ts", import.meta.url), "utf8");
    const panel = readFileSync(
      new URL("../src/components/registration/PrivateDetailsPanel.tsx", import.meta.url),
      "utf8",
    );
    expect(api).toContain("openPrivate");
    expect(api).toContain("/private-details");
    expect(api).not.toMatch(/\bfetch\s*\(/);
    expect(panel).not.toContain("localStorage");
    expect(panel).not.toContain("sessionStorage");
    expect(panel).not.toContain("useQuery");
    expect(panel).not.toContain("doctor");
  });
});
