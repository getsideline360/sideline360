import { describe, expect, it } from "@jest/globals";
import type { ChildDetails } from "@sm/contracts";
import type { SignupItem } from "@sm/domain";
import {
  checklist,
  detailsStatus,
  type Facts,
  mergeSettled,
  pageItems,
  rowsOf,
  type Snapshot,
} from "@/features/registration/checklistModel";
import { NO_DETAILS, settle } from "@/features/registration/detailsModel";
import { CONTACT, childDetails, completeDetails, storedItem } from "../fake-api/registrations";

const none = { done: false, missing: false };
const done = { done: true, missing: false };
const missing = { done: false, missing: true };
const facts = (over: Partial<Facts> = {}): Facts => ({
  program: done,
  unlocked: true,
  contacts: done,
  details: done,
  papers: done,
  ...over,
});
const states = (list: ReturnType<typeof checklist>) =>
  Object.fromEntries(list.rows.map((r) => [r.key, r.state]));

describe("[120a A1] the rows", () => {
  it("has a Papers row only when the season has papers", () => {
    expect(rowsOf(true)).toContain("papers");
    expect(rowsOf(false)).not.toContain("papers");
  });
});

describe("[120a A2, A5] locks, count and the next row", () => {
  it("opens only Program at first", () => {
    const list = checklist(rowsOf(true), facts({ program: none, unlocked: false }));
    expect(states(list)).toEqual({
      program: "todo",
      contacts: "locked",
      details: "locked",
      papers: "locked",
      pay: "locked",
    });
    expect(list).toMatchObject({ done: 0, next: "program" });
  });

  it("keeps the last row locked while a row above is not done, and points at the first such", () => {
    const list = checklist(rowsOf(true), facts({ details: missing, papers: none }));
    expect(states(list)).toMatchObject({ details: "missing", papers: "todo", pay: "locked" });
    expect(list).toMatchObject({ done: 2, next: "details" });
  });

  it("opens the last row when all above are done", () => {
    const list = checklist(rowsOf(false), facts());
    expect(states(list).pay).toBe("todo");
    expect(list).toMatchObject({ done: 3, next: "pay" });
  });

  it("[A7] a refused choice locks the last row and leaves the answered ones showing", () => {
    const list = checklist(rowsOf(true), facts({ program: missing }));
    expect(states(list)).toMatchObject({ program: "missing", contacts: "done", pay: "locked" });
    expect(list.next).toBe("program");
  });
});

const QUESTIONS: SignupItem[] = [
  "address",
  "contact_1",
  "health",
  "second_guardian",
  "doctor",
  "jersey",
];
const snapshot = (page: "contacts" | "details", details: ChildDetails, version = 3): Snapshot => ({
  ...settle({ version, items: pageItems(QUESTIONS, page) }, details, false, {}),
  season: NO_DETAILS.season,
  withheld: false,
});

describe("[120a A3] a details page", () => {
  it("asks for contacts on one page and everything else on the other", () => {
    expect(pageItems(QUESTIONS, "contacts")).toEqual(["contact_1", "second_guardian"]);
    expect(pageItems(QUESTIONS, "details")).toEqual(["address", "health", "doctor", "jersey"]);
  });

  it("needs the first contact, the address and health, and nothing else", () => {
    const empty = childDetails() as unknown as ChildDetails;
    const of = (page: "contacts" | "details") =>
      detailsStatus(QUESTIONS, page, empty, NO_DETAILS, undefined);
    expect(of("contacts").needed).toEqual(["contact_1"]);
    expect(of("details").needed).toEqual(["address", "health"]);
  });

  it("is done only after its Done, and not once something is typed since", () => {
    const stored = completeDetails() as unknown as ChildDetails;
    const settled = snapshot("contacts", stored);
    const of = (draft = NO_DETAILS, snap: Snapshot | undefined = settled) =>
      detailsStatus(QUESTIONS, "contacts", stored, draft, snap);
    expect(detailsStatus(QUESTIONS, "contacts", stored, NO_DETAILS, undefined).done).toBe(false);
    expect(of().done).toBe(true);
    const typed = {
      ...NO_DETAILS,
      edits: {
        contact_1: { version: 1, form: { name: "Someone", relationship: "Aunt", phone: "" } },
      },
    };
    expect(of(typed)).toMatchObject({ done: false, unsaved: true });
  });
});

describe("[120a A6] what both pages send", () => {
  const stored = childDetails({
    items: { contact_1: storedItem(CONTACT, 4) },
  }) as unknown as ChildDetails;

  it("is nothing until both have been done", () => {
    expect(mergeSettled(QUESTIONS, snapshot("contacts", stored), undefined)).toBeNull();
  });

  it("puts the versions each page saw together, in the season's order", () => {
    const merged = mergeSettled(
      QUESTIONS,
      snapshot("contacts", stored),
      snapshot("details", stored),
    );
    expect(Object.keys(merged?.details.seen ?? {})).toEqual([
      "address",
      "contact_1",
      "health",
      "doctor",
    ]);
    expect(merged?.details.seen.contact_1).toBe(4);
    expect(merged?.items).toEqual(QUESTIONS);
  });

  it("sends the older questions when the pages saw different ones", () => {
    const merged = mergeSettled(
      QUESTIONS,
      snapshot("contacts", stored, 3),
      snapshot("details", stored, 4),
    );
    expect(merged?.details.questionsVersion).toBe(3);
  });
});
