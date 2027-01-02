/** 037, 120a: what the sign-up tests share. The list and its pages are one route, so every test starts on the list. */
import { expect } from "@jest/globals";
import SignUp from "@/app/(tabs)/kids/sign-up/index";
import { setDoubleTapGuard } from "@/features/registration/useDoubleTapGuard";
import { press } from "./_support";
import {
  CODE,
  leoChild,
  openLinkPage,
  REG,
  type RegistrationApi,
  registrationApi,
  regSeasonWorld,
  sofiaChild,
} from "./fake-api/registrations";
import { renderApp } from "./render";

// Tests press at once; the guard has its own test.
setDoubleTapGuard(0);

export type Flow = Awaited<ReturnType<typeof renderApp>>;

export const linkApi = (link: Record<string, unknown> = {}) =>
  registrationApi(regSeasonWorld(), {
    link: openLinkPage({ children: [leoChild(), sofiaChild()], ...link }),
  });

export const open = (api: RegistrationApi = linkApi(), extra = {}) =>
  renderApp(<SignUp />, { api, params: { c: CODE }, ...extra });

export const row = (r: Flow, key: Row) => press(r, `signup-row-${key}`);
export type Row = "program" | "contacts" | "details" | "papers" | "pay";

/** The Program page (from the list when not already on it), with the child chosen. */
export async function start(r: Flow, childId: string = REG.leo): Promise<void> {
  if (!r.queryByTestId("signup-program")) await row(r, "program");
  if (r.queryByTestId(`signup-register-${childId}`)) await press(r, `signup-register-${childId}`);
}

/** From the list: Program done for a child whose grade preselects a division, ending on the list. */
export async function toList(r: Flow, childId: string = REG.leo, grade = "3"): Promise<void> {
  await start(r, childId);
  await pickGrade(r, grade);
  await press(r, "register-continue");
}

/** "Done" on Contacts and on Athlete details, with nothing to change. */
export async function doneDetails(r: Flow): Promise<void> {
  await row(r, "contacts");
  await press(r, "contacts-continue");
  await row(r, "details");
  await press(r, "details-continue");
}

/** One of the three shown, or through "Other grade…". */
export async function pickGrade(r: Flow, grade: string): Promise<void> {
  if (r.queryByTestId(`register-grade-${grade}`)) return press(r, `register-grade-${grade}`);
  await press(r, "register-other-grade");
  await press(r, `register-sheet-grade-${grade}`);
}

/** From the list to the last page, for a child whose details are complete and a season with no papers. */
export async function toCheck(r: Flow, childId: string = REG.leo, grade = "3"): Promise<void> {
  await toList(r, childId, grade);
  await doneDetails(r);
  await press(r, "signup-next");
}

export const isSelected = (r: Flow, testID: string): boolean => {
  const state = r.byTestId(testID).props.accessibilityState;
  return state?.selected === true || state?.checked === true;
};
export const isDisabled = (r: Flow, testID: string): boolean =>
  r.byTestId(testID).props.accessibilityState?.disabled === true;

const VIEWS = {
  list: "signup-list",
  program: "signup-program",
  contacts: "signup-contacts",
  details: "signup-step-3",
  papers: "signup-step-sign",
  pay: "signup-step-4",
  join: "signup-join",
} as const;

/** Exactly this page is shown. */
export function expectView(r: Flow, view: keyof typeof VIEWS): void {
  expect(Object.entries(VIEWS).filter(([, id]) => r.queryByTestId(id) !== null)).toEqual([
    [view, VIEWS[view]],
  ]);
}

export const rowState = (r: Flow, key: Row): string =>
  ["done", "todo", "missing", "locked"].find(
    (s) => r.queryByTestId(`signup-row-${key}-${s}`) !== null,
  ) ?? "absent";

/** Exit, which takes the origin's id when sign-up was opened from Home. */
export const exit = (r: Flow) =>
  press(r, r.queryByTestId("signup-close") ? "signup-close" : "back-to-home-origin");

export type Sent = { id: string; childId: string; grade: string; divisionId: string | null };

/**
 * Every POST /v1/registrations body, the failed ones too. `fail("never_arrives")` loses the next request;
 * `fail("answer_lost")` lets the server save it and loses the answer.
 */
export function watchRegistrations(api: RegistrationApi) {
  const impl = api as unknown as {
    handle(input: unknown, init?: { method?: string; body?: unknown }): Promise<unknown>;
  };
  const inner = impl.handle.bind(impl);
  const sent: Sent[] = [];
  let next: "never_arrives" | "answer_lost" | null = null;
  impl.handle = async (input, init) => {
    if (init?.method !== "POST" || !String(input).endsWith("/v1/registrations"))
      return inner(input, init);
    sent.push(JSON.parse(init.body as string) as Sent);
    const mode = next;
    next = null;
    if (mode === "never_arrives") throw new TypeError("Network request failed");
    const res = await inner(input, init);
    if (mode === "answer_lost") throw new TypeError("Network request failed");
    return res;
  };
  return {
    sent,
    fail: (mode: "never_arrives" | "answer_lost") => {
      next = mode;
    },
  };
}
