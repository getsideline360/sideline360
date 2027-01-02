import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, NetworkError } from "@sm/api-client";
import type { PaymentRow, SeasonPayments } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import {
  ALREADY_MARKED_COPY,
  actionErrorCopy,
  displayCents,
  failureCopy,
  filterRows,
  historyLines,
  latestPaymentFacts,
  mapFinanceFailure,
  pageCount,
  pageSlice,
  summaryCards,
  toListItem,
} from "../src/finance/view";

const paid: PaymentRow = {
  registrationId: "11111111-1111-4111-8111-111111111111",
  child: { firstName: "Alex", lastName: "Rivera" },
  divisionName: "3rd–4th",
  registrationStatus: "active",
  registeredOn: "2027-06-01",
  status: "paid",
  paidVia: "card",
  paidOn: "2027-06-02",
  refundedOn: null,
  payBy: null,
};

const unpaid: PaymentRow = {
  ...paid,
  registrationId: "22222222-2222-4222-8222-222222222222",
  child: { firstName: "Jordan", lastName: "Hale" },
  status: "unpaid",
  paidVia: null,
  paidOn: null,
};

const refunded: PaymentRow = {
  ...paid,
  registrationId: "33333333-3333-4333-8333-333333333333",
  child: { firstName: "Sam", lastName: "Ortiz" },
  registrationStatus: "withdrawn",
  status: "refunded",
  paidVia: "card",
  paidOn: "2027-06-03",
  refundedOn: "2027-07-20",
};

describe("finance view mapping", () => {
  it("maps a payment row from API fields without inventing an amount", () => {
    const item = toListItem(paid);
    expect(item.playerName).toBe("Alex Rivera");
    expect(item.statusLabel).toBe("Paid");
    expect(item.detail).toContain("Card");
    expect(item).not.toHaveProperty("amount");
  });

  it("shows withdrawn on the row detail", () => {
    expect(toListItem(refunded).registrationNote).toBe("Withdrawn");
  });

  it("renders summary amounts exactly as the API returned them", () => {
    const summary: SeasonPayments["summary"] = {
      paid: { count: 5, totalCents: 75000 },
      unpaid: { count: 2, owedCents: 30000 },
      refunded: { count: 1, totalCents: 15000 },
    };
    const cards = summaryCards(summary);
    expect(cards.map((card) => card.amountLabel)).toEqual([
      displayCents(75000),
      displayCents(30000),
      displayCents(15000),
    ]);
    expect(cards.map((card) => card.count)).toEqual([5, 2, 1]);
  });

  it("formats cents for display only", () => {
    expect(displayCents(15000)).toBe("$150");
    expect(displayCents(15050)).toBe("$150.50");
  });
});

describe("finance filter and search", () => {
  const rows = [paid, unpaid, refunded];

  it("filters by status", () => {
    expect(filterRows(rows, "unpaid", "").map((row) => row.registrationId)).toEqual([
      unpaid.registrationId,
    ]);
  });

  it("searches player name and status", () => {
    expect(filterRows(rows, "all", "jordan").map((row) => row.child.firstName)).toEqual(["Jordan"]);
    expect(filterRows(rows, "all", "refunded").map((row) => row.status)).toEqual(["refunded"]);
  });

  it("pages the filtered list", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...paid,
      registrationId: `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`,
    }));
    expect(pageCount(many.length)).toBe(2);
    expect(pageSlice(many, 2)).toHaveLength(2);
  });
});

describe("finance error mapping", () => {
  it("maps 403 and 404 separately", () => {
    expect(mapFinanceFailure(new ApiError(403, "not_admin"))).toBe("denied");
    expect(mapFinanceFailure(new ApiError(404, "not_found"), "detail")).toBe("missing");
    expect(mapFinanceFailure(new ApiError(404, "not_found"), "list")).toBe("denied");
    expect(mapFinanceFailure(new ApiError(409, "edit_conflict"))).toBe("conflict");
    expect(mapFinanceFailure(new NetworkError())).toBe("network");
    expect(failureCopy("denied").title).not.toMatch(/not found/i);
    expect(failureCopy("missing").title).toMatch(/not found/i);
    expect(failureCopy("network").title).toMatch(/finances/i);
  });

  it("shows plain copy when a mark is already paid", () => {
    expect(actionErrorCopy(new ApiError(409, "fee_already_paid"), "mark")).toBe(
      ALREADY_MARKED_COPY,
    );
    expect(actionErrorCopy(new ApiError(409, "fee_already_paid"), "mark")).not.toMatch(/API 409/);
  });
});

describe("finance history mapping", () => {
  it("shows card amounts from the history item", () => {
    expect(historyLines({ kind: "card", amountCents: 15000, on: "2027-06-02" }).title).toContain(
      "$150",
    );
  });

  it("reads method, date and amount from the original payment", () => {
    const facts = latestPaymentFacts({
      registrationId: paid.registrationId,
      seasonName: "Fall 2027",
      child: paid.child,
      divisionName: paid.divisionName,
      registrationStatus: "active",
      feeCents: 15000,
      status: "paid",
      paidTwice: false,
      history: [{ kind: "card", amountCents: 15000, on: "2027-06-02" }],
      can: { markPaid: false, undoMark: false },
    });
    expect(facts.method).toBe("Card");
    expect(facts.amountLabel).toBe(displayCents(15000));
  });

  it("keeps the original method on a refunded payment", () => {
    const facts = latestPaymentFacts({
      registrationId: refunded.registrationId,
      seasonName: "Fall 2027",
      child: refunded.child,
      divisionName: refunded.divisionName,
      registrationStatus: "withdrawn",
      feeCents: 15000,
      status: "refunded",
      paidTwice: false,
      history: [
        { kind: "refund", amountCents: 15000, on: "2027-07-20" },
        { kind: "card", amountCents: 15000, on: "2027-06-03" },
      ],
      can: { markPaid: false, undoMark: false },
    });
    expect(facts.method).toBe("Card");
    expect(facts.method).not.toBe("Refund");
  });

  it("does not treat an undone mark as the payment method", () => {
    const facts = latestPaymentFacts({
      registrationId: unpaid.registrationId,
      seasonName: "Fall 2027",
      child: unpaid.child,
      divisionName: unpaid.divisionName,
      registrationStatus: "active",
      feeCents: 15000,
      status: "unpaid",
      paidTwice: false,
      history: [
        {
          kind: "mark",
          method: "cash",
          note: "Cash at the field",
          by: "Sarah Jenkins",
          on: "2027-01-01",
          undone: { by: "Sarah Jenkins", on: "2027-01-01" },
        },
      ],
      can: { markPaid: true, undoMark: false },
    });
    expect(facts.method).toBeNull();
  });
});

describe("finance client guardrails", () => {
  const dir = join(import.meta.dirname, "../src/finance");
  const files = readdirSync(dir).filter((name) => name.endsWith(".ts") || name.endsWith(".tsx"));

  it("does not call fetch or refund routes", () => {
    for (const name of files) {
      const text = readFileSync(join(dir, name), "utf8");
      expect(text, name).not.toMatch(/\bfetch\s*\(/);
      expect(text, name).not.toMatch(/\/refund/);
    }
  });

  it("calls only the existing mark and undo-mark endpoints for writes", () => {
    const api = readFileSync(join(dir, "finance-api.ts"), "utf8");
    expect(api).toMatch(/\/mark/);
    expect(api).toMatch(/undo-mark/);
    expect(api).not.toMatch(/headers:\s*\{/);
  });

  it("renders no refund, charge or void controls", () => {
    const ui = ["FinancePage.tsx", "PaymentDrawer.tsx"]
      .map((name) => readFileSync(join(dir, name), "utf8"))
      .join("\n");
    expect(ui).not.toMatch(/Issue Refund/i);
    expect(ui).not.toMatch(/\bCharge\b/);
    expect(ui).not.toMatch(/\bVoid\b/);
    expect(ui).not.toMatch(/Download receipt/i);
  });
});
