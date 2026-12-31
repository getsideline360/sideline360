import type { TeamEventAnswers } from "@sm/contracts";
import type { IconName } from "@/ui";
import { WHO } from "./wording";

export type Answers = NonNullable<TeamEventAnswers["answers"]>;
export type Name = NonNullable<Answers["names"]>[number];
export type Group = "not-going" | "no-answer" | "going";

/** The sheet's order: the children who will be missing come first. */
const ORDER: readonly Group[] = ["not-going", "no-answer", "going"];

export const GROUPS: Record<
  Group,
  { label: string; icon: IconName; going: boolean | null; count: (a: Answers) => number }
> = {
  going: { label: WHO.going, icon: "check", going: true, count: (a) => a.going },
  "not-going": { label: WHO.notGoing, icon: "close", going: false, count: (a) => a.notGoing },
  "no-answer": { label: WHO.noAnswer, icon: "question", going: null, count: (a) => a.noAnswer },
};

/** The groups the sheet lists: `first` on top, the rest in their usual order, empty ones left out. */
export function sheetGroups(answers: Answers, first: Group | null): Group[] {
  const order = first ? [first, ...ORDER.filter((g) => g !== first)] : ORDER;
  return order.filter((g) => GROUPS[g].count(answers) > 0);
}
