/**
 * The logic of the registration checklist (120a): which rows there are, which page asks what, each row's state, the count and the next
 * row, and what the two details pages send together. Pure.
 */
import type { ChildDetails, RegisterDetails } from "@sm/contracts";
import type { ChildItem, SignupItem } from "@sm/domain";
import {
  askedChildItems,
  checkDetails,
  type DetailsDraft,
  type Edits,
  editsDiffer,
  type Settled,
} from "./detailsModel";

export type RowKey = "program" | "contacts" | "details" | "papers" | "pay";
export type RowState = "done" | "todo" | "missing" | "locked";
/** The two pages the child's details are split into. */
export type DetailsPage = "contacts" | "details";
export const DETAILS_PAGES: readonly DetailsPage[] = ["contacts", "details"];

const CONTACTS: readonly SignupItem[] = ["contact_1", "contact_2", "second_guardian"];

export const pageOf = (item: SignupItem): DetailsPage =>
  CONTACTS.includes(item) ? "contacts" : "details";

export const pageItems = (items: readonly SignupItem[], page: DetailsPage): SignupItem[] =>
  items.filter((i) => pageOf(i) === page);

/** The edits of the items given, or of all the others. */
export function editsOf(edits: Edits, items: readonly SignupItem[], keep = true): Edits {
  return Object.fromEntries(
    Object.entries(edits).filter(([item]) => items.includes(item as ChildItem) === keep),
  ) as Edits;
}

/** A season with no papers has no Papers row. */
export const rowsOf = (papers: boolean): RowKey[] =>
  papers
    ? ["program", "contacts", "details", "papers", "pay"]
    : ["program", "contacts", "details", "pay"];

export type RowFact = { done: boolean; missing: boolean };

export type Facts = {
  program: RowFact;
  /**
   * The middle rows open: a child, grade and division are chosen. They stay open when the club has since refused the choice, so what
   * was answered still shows.
   */
  unlocked: boolean;
  contacts: RowFact;
  details: RowFact;
  papers: RowFact;
};

const stateOf = ({ done, missing }: RowFact): RowState =>
  missing ? "missing" : done ? "done" : "todo";

export function checklist(rows: readonly RowKey[], facts: Facts) {
  const states = new Map<RowKey, RowState>();
  for (const row of rows) {
    if (row === "program") states.set(row, stateOf(facts.program));
    else if (row === "pay") {
      // The last row: only when every row above is done.
      const ready = [...states.values()].every((s) => s === "done");
      states.set(row, ready ? "todo" : "locked");
    } else states.set(row, facts.unlocked ? stateOf(facts[row]) : "locked");
  }
  return {
    rows: rows.map((key) => ({ key, state: states.get(key) ?? "locked" })),
    done: [...states.values()].filter((s) => s === "done").length,
    /** The first row that isn't done: the button under the list. */
    next: rows.find((r) => states.get(r) !== "done") ?? "pay",
  };
}

/** What "Done" on a details page settled, with the draft it was settled from. */
export type Snapshot = Settled & { season: DetailsDraft["season"]; withheld: boolean };

export type DetailsStatus = {
  done: boolean;
  /** Needed answers with nothing in them. */
  needed: readonly ChildItem[];
  /** Something typed that can't be saved as it is. */
  invalid: boolean;
  /** Typed or ticked since the last "Done". */
  unsaved: boolean;
};

const NEEDED: readonly ChildItem[] = ["address", "contact_1", "health"];

export function detailsStatus(
  questions: readonly SignupItem[],
  page: DetailsPage,
  details: ChildDetails,
  draft: DetailsDraft,
  snapshot: Snapshot | undefined,
): DetailsStatus {
  const items = pageItems(questions, page);
  const found = checkDetails(items, details, draft);
  const needed = NEEDED.filter((i) => {
    if (!items.includes(i) || (i === "address" && found.withheld)) return false;
    const e = found.errors[i];
    // A needed answer left blank, and not one typed wrongly.
    return e !== undefined && Object.keys(e).length === 1 && "_" in e;
  });
  const errorCount = Object.keys(found.errors).length + Object.keys(found.seasonErrors).length;
  const edits = editsOf(draft.edits, items);
  const typed = editsDiffer(details, found.withheld ? editsOf(edits, ["address"], false) : edits);
  const moved =
    page === "details" &&
    (snapshot
      ? snapshot.season !== draft.season || snapshot.withheld !== draft.withheld
      : Object.keys(draft.season).length > 0 || draft.withheld);
  const unsaved = typed || moved;
  return {
    done: snapshot !== undefined && found.ok && !unsaved,
    needed,
    invalid: errorCount > needed.length,
    unsaved,
  };
}

/**
 * What the sign-up sends, from what each page settled. Null while a page hasn't been. The versions the parent saw are those of each
 * page's own "Done"; two pages settled against different questions send the older, which the server refuses.
 */
export function mergeSettled(
  questions: readonly SignupItem[],
  contacts: Snapshot | undefined,
  details: Snapshot | undefined,
): Settled | null {
  if (!contacts || !details) return null;
  const seen: RegisterDetails["seen"] = {};
  for (const item of askedChildItems(questions)) {
    const from = pageOf(item) === "contacts" ? contacts : details;
    if (item in from.details.seen) seen[item] = from.details.seen[item] ?? null;
  }
  return {
    items: questions.filter((i) => contacts.items.includes(i) || details.items.includes(i)),
    details: {
      questionsVersion: Math.min(
        contacts.details.questionsVersion,
        details.details.questionsVersion,
      ),
      seen,
      addressWithheld: details.details.addressWithheld,
      answers: details.details.answers,
    },
  };
}
