import type { ChildDetails, JoinWaitlistRequest, RegisterRequest } from "@sm/contracts";
import {
  type ChildItem,
  gradeNow,
  isChildItem,
  SCHOOL_GRADES,
  SHARING_WORDING_VERSION,
  WAITLIST_SHARING_VERSION,
} from "@sm/domain";
import { home } from "@sm/theme";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { Stack, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { announce } from "@/a11y/announce";
import { focusNode, useFocusWhenReady } from "@/a11y/focus";
import { api, isApiError, NetworkError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { clearPendingInvite, loadPendingInviteEntry } from "@/auth/pendingInvite";
import { FIND } from "@/features/clubs/wording";
import { ActionError, AlertText, LoadError } from "@/features/common/errors";
import { JoinWaitlist } from "@/features/waitlist/JoinWaitlist";
import { waitlistApi } from "@/features/waitlist/waitlistApi";
import { JOIN } from "@/features/waitlist/wording";
import { SignStep } from "@/features/waivers/SignStep";
import {
  type ChildPapers,
  EMPTY_PAPER,
  hasPapers,
  leftToSign,
  signaturesOf,
  standing,
} from "@/features/waivers/signDraft";
import { PAPER, SIGN } from "@/features/waivers/wording";
import { Button, Heading, Placeholder, Screen, type Text } from "@/ui";
import {
  checklist,
  DETAILS_PAGES,
  type DetailsPage,
  detailsStatus,
  editsOf,
  mergeSettled,
  pageItems,
  pageOf,
  type RowKey,
  rowsOf,
  type Snapshot,
} from "./checklistModel";
import {
  checkDetails,
  type DetailsDraft,
  editsDiffer,
  hiddenItem,
  type ItemErrors,
  movedSince,
  NO_DETAILS,
  rebase,
  settle,
  touched,
  unsent,
} from "./detailsModel";
import { ANSWER_LABELS, DETAILS, ITEM_LABELS } from "./detailsWording";
import { markPayAfterRegister } from "./payAfterRegister";
import { registrationApi } from "./registrationApi";
import { SignUpCheck } from "./SignUpCheck";
import { SignUpDetails } from "./SignUpDetails";
import { SignUpDivision } from "./SignUpDivision";
import { SignUpHeader } from "./SignUpHeader";
import { SignUpList, SignUpListBar, type SignUpListRow } from "./SignUpList";
import { SignUpSeason } from "./SignUpSeason";
import {
  type Answers,
  divisionChoice,
  LET_ORG_CHOOSE,
  NO_ANSWERS,
  type OpenPage,
  pickedFor,
  requestFor,
  type Tried,
} from "./signUpAnswers";
import { useDoubleTapGuard } from "./useDoubleTapGuard";
import { useLeaveSignUp } from "./useLeaveSignUp";
import { useChildDetails, useRegistrationLink } from "./useRegistrationQueries";
import { CHECKLIST, FORM, gradeLine, SIGN_UP, STEPS } from "./wording";

/** Back waits for the answer while a sign-up is sent, so a stalled connection must end: then the offline banner, and Try again. */
const SEND_LIMIT_MS = 20_000;

function withinLimit<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new NetworkError()), SEND_LIMIT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}
const sendWithinLimit = (body: RegisterRequest) => withinLimit(registrationApi.register(body));

/** 049: what a 422 names when a signature was refused. */
const SIGNATURE_KEYS = ["typedName", "childTypedName", "answer", "signatures"];

/** The items and answers of a season a 422 can name (047). */
const ANSWER_KEYS = [
  "jersey",
  "pants",
  "tshirt",
  "shorts",
  "headIn",
  "heightIn",
  "weightLb",
  "tackleSeasons",
  "jerseyNumbers",
  "volunteer",
  "siblingsTogether",
];

type Problems = {
  errors: ItemErrors;
  season: Readonly<Record<string, string>>;
  notice: string | null;
  changed: readonly ChildItem[];
  /** The club refused a sign-up over this page: its row says `notice`. */
  refused: boolean;
};
const NO_PROBLEMS: Problems = {
  errors: {},
  season: {},
  notice: null,
  changed: [],
  refused: false,
};

/** The list, or the page over it: a row's, the join page for a full division (050), or the last one. */
type View = RowKey | "list" | "join";

/**
 * Signing a child up for a season (009, 037; H-1, H-2), opened by a registration link over the Family tab. One list of things to do
 * (120a), each with a page behind it: Program (the child, grade and division), Contacts and Athlete details (047, saved on "Done"),
 * the papers to sign (049, when the season has some), then the check of what the org will see, which registers. One route holds the
 * list, the pages and each child's answers, so Back keeps them; nothing typed is stored on the phone. Closed, not-yet-open and unknown
 * links say so and offer nothing (an unknown code reveals nothing). The season is read again on return, so a child added meanwhile
 * appears; a link that closes after it was opened keeps the list, and the send is refused.
 * 050: a full division with a waitlist opens the join page from Program. A refusal returns to the list with the row marked and the
 * page read again, keeping what was typed.
 * Afterwards the page is replaced by the child's page (`dismissTo` Family, then push), and by the pay step over it when a fee is owed
 * and the org takes cards. The pending link saved across sign-in is cleared once the page has loaded.
 */
export function SignUpFlow({
  code,
  onDirty,
}: {
  code: string;
  /** Told whether there are answers to lose (`SignUpPage` asks before it shows another link's season). */
  onDirty: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useRegistrationLink(code);
  const kids = useQuery({ queryKey: queryKeys.children, queryFn: api.listChildren });
  const slots = useMemo(
    () => new Map((kids.data?.children ?? []).map((k) => [k.id, k.colorSlot])),
    [kids.data],
  );
  useRefreshOnFocus(query.refetch);

  const [view, setView] = useState<View>("list");
  const [childId, setChildId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Readonly<Record<string, Answers>>>({});
  const tried = useRef(new Map<string, Tried>());
  // The page leaves on the render after a sign-up, when the guard is off: leaving from the request's own callback let the guard hold
  // the pop and repeat it after the push, which popped the child's page too (release blocker 25).
  // `id` null: joined the waitlist, so there is no registration to point at.
  const [registered, setRegistered] = useState<{ id: string | null; childId: string } | null>(null);

  // The last open page: the list and its pages keep their words when the link closes while they are being filled in.
  const lastOpen = useRef<OpenPage | null>(null);
  if (query.data?.state === "open") lastOpen.current = query.data;
  const page = lastOpen.current;
  const child = page?.children.find((c) => c.id === childId) ?? null;
  const waivers = page?.waivers ?? [];
  const chosen = (child && answers[child.id]) ?? NO_ANSWERS;

  // 047: read once a child is chosen, for last time's grade, then the details pages.
  const detailsQuery = useChildDetails(child?.id ?? "", child !== null);
  const details = detailsQuery.data;
  // Last time's grade moved up, until the parent picks one.
  const lastGrade = SCHOOL_GRADES.find((g) => g === details?.last?.grade);
  const suggested =
    page && details?.last && lastGrade
      ? gradeNow(lastGrade, details.last.ageAsOf, page.season.ageAsOf)
      : null;
  const mine = chosen.grade === null ? { ...chosen, grade: suggested } : chosen;
  const choice = page && child ? divisionChoice(page, child, mine) : null;
  const [drafts, setDrafts] = useState<Readonly<Record<string, DetailsDraft>>>({});
  const draft = (child && drafts[child.id]) || NO_DETAILS;
  const setDraft = (id: string, next: DetailsDraft) => {
    setDrafts((all) => ({ ...all, [id]: next }));
  };
  const latestDrafts = useRef(drafts);
  latestDrafts.current = drafts;
  // What each details page's "Done" settled, by child; dropped when the club refuses it.
  const [settled, setSettled] = useState<
    Readonly<Record<string, Partial<Record<DetailsPage, Snapshot>>>>
  >({});
  const snapshots = (child && settled[child.id]) || {};
  const [problemsBy, setProblemsBy] = useState<Readonly<Record<string, Problems>>>({});
  const problemsOf = (part: DetailsPage): Problems =>
    (child && problemsBy[`${child.id}:${part}`]) || NO_PROBLEMS;
  const setProblems = (childId: string, part: DetailsPage, next: Problems) => {
    setProblemsBy((all) => ({ ...all, [`${childId}:${part}`]: next }));
  };
  /** The details pages the parent has been on: what they lack is then said in amber. */
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set());
  // 050: why the choice of division has to be looked at again, by child.
  const [programNotice, setProgramNotice] = useState<Readonly<Record<string, string | null>>>({});
  const programWhy = (child && programNotice[child.id]) || null;

  // 049: signatures are per child; what was opened holds for the whole sign-up, as the server's record of it does.
  const [papers, setPapers] = useState<Readonly<Record<string, ChildPapers>>>({});
  const childPapers: ChildPapers = (child && papers[child.id]) || {};
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());
  const [signNotices, setSignNotices] = useState<Readonly<Record<string, string | null>>>({});
  const signNotice = (child && signNotices[child.id]) || null;
  const setSignNotice = (childId: string, notice: string | null) => {
    setSignNotices((all) => ({ ...all, [childId]: notice }));
  };
  // 049: said on the last page once the club asks for no papers any more.
  const [papersGone, setPapersGone] = useState<ReadonlySet<string>>(() => new Set());
  const [reloading, setReloading] = useState(false);
  /** What "Done" could not accept on the open page. */
  const [stopped, setStopped] = useState<string | null>(null);

  /**
   * Something changed or was refused: read both again, keeping what was typed, and mark the details pages it names. `from`: the page
   * whose save was refused, which is stayed on; null: the sign-up was refused, so back to the list.
   */
  const recheck = async (
    childId: string,
    fields: Readonly<Record<string, string>>,
    seen: Partial<Record<ChildItem, number | null>>,
    from: DetailsPage | null,
    why: string | null = null,
  ) => {
    const [, fresh] = await Promise.all([query.refetch(), detailsQuery.refetch()]);
    const now = fresh.data;
    const changed = now ? movedSince(now, seen) : [];
    const named = Object.keys(fields);
    const hit = new Set<DetailsPage>();
    if (from) hit.add(from);
    else {
      for (const key of named) {
        if (isChildItem(key)) hit.add(pageOf(key));
        else if (ANSWER_KEYS.includes(key) || key === "addressWithheld") hit.add("details");
      }
      if (fields.details) for (const item of changed) hit.add(pageOf(item));
      if (hit.size === 0 || fields.questions) for (const part of DETAILS_PAGES) hit.add(part);
    }
    if (now)
      setDrafts((all) => {
        const old = all[childId] ?? NO_DETAILS;
        const items = (page?.questions.items ?? []).filter((i) => hit.has(pageOf(i)));
        return {
          ...all,
          [childId]: {
            ...old,
            edits: {
              ...editsOf(old.edits, items, false),
              ...rebase(now, editsOf(old.edits, items)),
            },
            withheld: old.withheld && !fields.addressWithheld,
          },
        };
      });
    setSettled((all) => {
      const next = { ...all[childId] };
      for (const part of hit) delete next[part];
      return { ...all, [childId]: next };
    });
    for (const part of hit) {
      const mine = changed.filter((i) => pageOf(i) === part);
      const errors: Partial<Record<ChildItem, Record<string, string>>> = {};
      for (const key of named)
        if (isChildItem(key) && pageOf(key) === part) errors[key] = { _: DETAILS.checkItem };
      setProblems(childId, part, {
        errors,
        season:
          part === "details"
            ? Object.fromEntries(
                named.filter((k) => ANSWER_KEYS.includes(k)).map((k) => [k, DETAILS.checkItem]),
              )
            : {},
        notice:
          why ??
          (fields.questions
            ? DETAILS.questionsChanged
            : fields.details
              ? DETAILS.detailsChanged(mine.map((i) => ITEM_LABELS[i]))
              : DETAILS.fix),
        changed: mine,
        refused: from === null,
      });
    }
    if (from === null) setView("list");
  };

  /** 049: the papers changed under a sign-up: read them again, then show what is left to sign. */
  const backToPapers = async (childId: string) => {
    setReloading(true);
    const { data } = await query.refetch();
    setReloading(false);
    const asked = data?.state === "open" ? data.waivers.length > 0 : waivers.length > 0;
    if (asked) {
      setSignNotice(childId, SIGN.papersChanged);
      // The page itself stays open when it was the one to find out.
      setView((v) => (v === "papers" ? v : "list"));
    } else {
      setPapersGone((all) => new Set(all).add(childId));
      setView((v) => (v === "papers" ? "list" : v));
    }
  };

  /** 050: what was chosen can't be had any more: read the season again and mark Program, keeping what was typed. */
  const backToProgram = async (childId: string, why: (fresh: OpenPage) => string) => {
    setReloading(true);
    const { data } = await query.refetch();
    setReloading(false);
    const fresh = data?.state === "open" ? data : lastOpen.current;
    setProgramNotice((all) => ({ ...all, [childId]: fresh ? why(fresh) : null }));
    setView("list");
  };
  const nameOf = (fresh: OpenPage, divisionId: string) =>
    fresh.divisions.find((d) => d.id === divisionId)?.name ??
    page?.divisions.find((d) => d.id === divisionId)?.name ??
    null;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  const register = useMutation({
    mutationFn: sendWithinLimit,
    onSuccess: (done, sent) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.childRegistrations(sent.childId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(sent.childId) });
      // This page is being popped: marked stale (its next visit reads again), not read now.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.registrationLink(code),
        refetchType: "none",
      });
      setRegistered({ id: done.registrationId, childId: sent.childId });
    },
    onError: (error, sent) => {
      if (isApiError(error)) {
        const fields = error.fields ?? {};
        if (error.code === "division_full") {
          register.reset();
          void backToProgram(sent.childId, (fresh) =>
            JOIN.nowFull(sent.divisionId === null ? null : nameOf(fresh, sent.divisionId)),
          );
          return;
        }
        const stale = error.code === "edit_conflict" && (fields.questions || fields.details);
        const named =
          error.code === "validation_failed" &&
          Object.keys(fields).some(
            (k) => isChildItem(k) || ANSWER_KEYS.includes(k) || k === "addressWithheld",
          );
        if (stale || named) {
          register.reset();
          void recheck(sent.childId, fields, sent.details?.seen ?? {}, null);
          return;
        }
        if (error.code === "edit_conflict" && fields.waivers) {
          register.reset();
          void backToPapers(sent.childId);
          return;
        }
        if (error.code === "waiver_not_opened") {
          // The server's record of the opening is gone (over a day old): that paper is opened and signed again.
          const stale = waivers.filter((w) => fields[w.kind]);
          setOpened((all) => new Set([...all].filter((id) => stale.every((w) => w.fileId !== id))));
          setPapers((all) => {
            const next = { ...all[sent.childId] };
            for (const w of stale) next[w.kind] = { ...(next[w.kind] ?? EMPTY_PAPER), done: null };
            return { ...all, [sent.childId]: next };
          });
          register.reset();
          setSignNotice(sent.childId, SIGN.notOpened);
          setView("list");
          return;
        }
        if (
          error.code === "validation_failed" &&
          SIGNATURE_KEYS.some((k) => fields[k] !== undefined)
        ) {
          setPapers((all) => {
            const next = { ...all[sent.childId] };
            for (const w of waivers)
              next[w.kind] = { ...(next[w.kind] ?? EMPTY_PAPER), done: null };
            return { ...all, [sent.childId]: next };
          });
          register.reset();
          setSignNotice(sent.childId, SIGN.fix);
          setView("list");
          return;
        }
        // Refused (already registered, closed, a removed division): what this page shows is out of date, Program included.
        void query.refetch();
      }
    },
  });

  // 050: one id per child while the grade and division stand (ADR 0014).
  const joins = useRef(new Map<string, JoinWaitlistRequest>());
  const join = useMutation({
    mutationFn: (body: JoinWaitlistRequest) => withinLimit(waitlistApi.join(body)),
    onSuccess: (_done, sent) => {
      for (const queryKey of [
        queryKeys.childRegistrations(sent.childId),
        queryKeys.childActivity(sent.childId),
        queryKeys.needsYou,
      ])
        void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.registrationLink(code),
        refetchType: "none",
      });
      const name = page?.children.find((c) => c.id === sent.childId)?.firstName ?? "";
      const division = page?.divisions.find((d) => d.id === sent.divisionId)?.name ?? "";
      announce(JOIN.joined(name, division));
      setRegistered({ id: null, childId: sent.childId });
    },
    onError: (error, sent) => {
      if (!isApiError(error)) return;
      const who = page?.children.find((c) => c.id === sent.childId)?.firstName ?? "";
      const say = (fresh: OpenPage) => nameOf(fresh, sent.divisionId) ?? "";
      const why: ((fresh: OpenPage) => string) | null =
        error.code === "already_waiting"
          ? () => JOIN.already(who)
          : error.code === "division_open"
            ? (fresh) => JOIN.nowOpen(say(fresh), who)
            : error.code === "waitlist_off"
              ? (fresh) => JOIN.off(say(fresh))
              : error.code === "gone" && error.fields?.divisionId
                ? () => FORM.divisionGone
                : null;
      // The first send went through and its entry has ended since: the next try is a new request.
      const ended = error.code === "gone" && !error.fields?.divisionId;
      if (ended) {
        joins.current.delete(sent.childId);
        for (const queryKey of [
          queryKeys.childRegistrations(sent.childId),
          queryKeys.childActivity(sent.childId),
          queryKeys.needsYou,
        ])
          void queryClient.invalidateQueries({ queryKey });
        join.reset();
        void backToProgram(sent.childId, () => JOIN.ended(who));
      } else if (why) {
        join.reset();
        void backToProgram(sent.childId, why);
      } else void query.refetch();
    },
  });

  const sendJoin = () => {
    const divisionId = choice?.selected;
    if (!child || mine.grade === null || !divisionId) return;
    const last = joins.current.get(child.id);
    const id =
      last && last.grade === mine.grade && last.divisionId === divisionId ? last.id : randomUUID();
    const body: JoinWaitlistRequest = {
      id,
      code,
      childId: child.id,
      grade: mine.grade,
      divisionId,
      sharingWordingVersion: WAITLIST_SHARING_VERSION,
    };
    joins.current.set(child.id, body);
    join.mutate(body);
  };

  // 047: last time's grade is only a suggestion until the parent leaves Program with it.
  const questions = page?.questions.items ?? [];
  const joining = choice?.joining === true;
  const chosenInFull =
    child !== null &&
    child.registration === null &&
    mine.grade !== null &&
    choice !== null &&
    choice.selected !== null &&
    !joining;
  const unsigned = leftToSign(waivers, childPapers);
  const statusOf = (part: DetailsPage) =>
    details ? detailsStatus(questions, part, details, draft, snapshots[part]) : null;
  const status = { contacts: statusOf("contacts"), details: statusOf("details") };
  const factOf = (part: DetailsPage) => {
    const s = status[part];
    const problems = problemsOf(part);
    const seen = child !== null && visited.has(`${child.id}:${part}`);
    return {
      done: s?.done === true && !problems.refused,
      missing:
        problems.refused ||
        (seen && s !== null && !s.done && (s.needed.length > 0 || s.invalid || s.unsaved)),
    };
  };
  const list = checklist(rowsOf(waivers.length > 0), {
    program: {
      done: chosenInFull && programWhy === null,
      missing: child !== null && (programWhy !== null || !chosenInFull),
    },
    unlocked: chosenInFull || (programWhy !== null && mine.grade !== null),
    contacts: factOf("contacts"),
    details: factOf("details"),
    papers: { done: unsigned === 0 && signNotice === null, missing: signNotice !== null },
  });
  const ready = mergeSettled(questions, snapshots.contacts, snapshots.details);

  // A child who is no longer mine has no page but Program. Nor is there a Papers page once the club asks for nothing, or a join page
  // once the division takes sign-ups.
  // A link that closed or went away with no child chosen: the list says so, in place of a Program page that is out of date.
  const linkShut = query.data !== undefined && query.data.state !== "open";
  const at: View =
    view === "list" || (view === "program" && !(child === null && linkShut))
      ? view
      : child === null
        ? "list"
        : view === "join"
          ? joining
            ? "join"
            : "program"
          : (view === "papers" && waivers.length === 0) || (view === "pay" && !ready)
            ? "list"
            : view;
  const busy = register.isPending || join.isPending || saving || reloading;
  // Per child, and only while the club still asks for none.
  const payNotice =
    child && papersGone.has(child.id) && waivers.length === 0 ? SIGN.papersGone : null;
  // Never a check with a paper unsigned: one that changed while the parent was on it sends them back.
  if (at === "pay" && child && unsigned > 0 && !busy) {
    setSignNotice(child.id, SIGN.papersChanged);
    setView("list");
  }

  const clear = () => {
    join.reset();
    register.reset();
    setSaveError(null);
    setStopped(null);
  };
  const openRow = (row: View) => {
    clear();
    setView(row);
  };
  /** The preselection and last time's grade become the parent's own, so a later read of the season can't change them. */
  const keepChoice = () => {
    if (child && mine.grade !== null && choice?.selected) {
      const kept = { grade: mine.grade, picked: choice.selected };
      setAnswers((all) => ({ ...all, [child.id]: kept }));
    }
  };
  const backToList = () => {
    clear();
    if (at === "join") return setView("program");
    if (at === "program") keepChoice();
    if (child && (at === "contacts" || at === "details"))
      setVisited((all) => new Set(all).add(`${child.id}:${at}`));
    setView("list");
  };

  // A child who has been registered meanwhile leaves nothing to lose.
  const open = new Set(page?.children.filter((c) => c.registration === null).map((c) => c.id));
  const dirty =
    Object.entries(answers).some(([id, a]) => a.grade !== null && open.has(id)) ||
    Object.entries(drafts).some(([id, d]) => touched(d) && open.has(id)) ||
    Object.entries(papers).some(([id, p]) => hasPapers(p) && open.has(id));
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  // The last button appears about where the list's was: the second tap of a double tap must not agree to words not yet read.
  const tooSoon = useDoubleTapGuard(at !== "list" && at !== "program");
  const { exit, exitTestID, dialog } = useLeaveSignUp({
    code,
    onPage: at !== "list",
    busy,
    dirty,
    done: registered !== null,
    onBackToList: backToList,
  });

  const programDone = () => {
    if (!child) return setStopped(CHECKLIST.pickChild);
    if (mine.grade === null) return setStopped(CHECKLIST.pickGrade(child.firstName));
    if (!choice?.selected) return setStopped(CHECKLIST.pickDivision);
    keepChoice();
    setProgramNotice((all) => ({ ...all, [child.id]: null }));
    openRow(joining ? "join" : "list");
  };

  /** "Done" on Contacts or Athlete details: that page's changed items are saved, then the list. */
  const detailsDone = async (part: DetailsPage) => {
    if (!page || !child || !details || saving) return;
    const items = pageItems(page.questions.items, part);
    const found = checkDetails(items, details, draft);
    setSaveError(null);
    setStopped(null);
    const childId = child.id;
    if (!found.ok) {
      const named = [
        ...Object.keys(found.errors).map((i) => ITEM_LABELS[i as ChildItem]),
        ...Object.keys(found.seasonErrors).map(
          (k) => ANSWER_LABELS[k as keyof typeof ANSWER_LABELS],
        ),
      ];
      setStopped(named.join(", "));
      setProblems(childId, part, {
        errors: found.errors,
        season: found.seasonErrors,
        notice: DETAILS.fix,
        changed: [],
        refused: problemsOf(part).refused,
      });
      return;
    }
    const version = page.questions.version;
    let stored: ChildDetails = details;
    if (Object.keys(found.changes).length > 0) {
      setSaving(true);
      try {
        stored = await withinLimit(
          registrationApi.saveChildDetails(childId, { items: found.changes }),
        );
        queryClient.setQueryData(queryKeys.childDetails(childId), stored);
        queryClient.setQueryData(queryKeys.childDetailsSheet(childId), stored);
        void queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(childId) });
        // What was typed while it was saving stays, and keeps the parent here to look at it.
        const now = latestDrafts.current[childId] ?? NO_DETAILS;
        const later = unsent(editsOf(draft.edits, items), editsOf(now.edits, items), stored);
        setDrafts((all) => ({
          ...all,
          [childId]: { ...now, edits: { ...editsOf(now.edits, items, false), ...later } },
        }));
        if (
          editsDiffer(stored, later) ||
          (part === "details" && (now.season !== draft.season || now.withheld !== draft.withheld))
        ) {
          setProblems(childId, part, NO_PROBLEMS);
          return;
        }
      } catch (error) {
        const seen = settle({ version, items }, details, false, {}).details.seen;
        if (isApiError(error, "edit_conflict")) {
          await recheck(childId, { details: "changed" }, seen, part);
        } else if (isApiError(error, "address_hidden")) {
          await recheck(childId, {}, seen, part, DETAILS.nowHidden);
        } else if (isApiError(error, "validation_failed") && error.fields) {
          await recheck(childId, error.fields, seen, part);
        } else setSaveError(error);
        return;
      } finally {
        setSaving(false);
      }
    }
    const snapshot: Snapshot = {
      ...settle({ version, items }, stored, found.withheld, found.answers),
      season: draft.season,
      withheld: draft.withheld,
    };
    setSettled((all) => ({ ...all, [childId]: { ...all[childId], [part]: snapshot } }));
    setProblems(childId, part, NO_PROBLEMS);
    openRow("list");
  };

  const papersDone = () => {
    if (!child) return;
    if (unsigned > 0) {
      const left = waivers.filter((w) => !standing(w, childPapers[w.kind]));
      return setStopped(CHECKLIST.stillToSign(left.map((w) => PAPER[w.kind])));
    }
    setSignNotice(child.id, null);
    openRow("list");
  };

  const submit = () => {
    if (!page || !child || mine.grade === null || !ready) return;
    const selected = pickedFor(page, child, mine);
    if (selected === null) return;
    const divisionId = selected === LET_ORG_CHOOSE ? null : selected;
    const signatures = signaturesOf(waivers, childPapers);
    if (signatures === null) return;
    const request = requestFor(
      tried.current.get(child.id),
      {
        grade: mine.grade,
        divisionId,
        details: ready.details,
        ...(signatures ? { signatures } : null),
      },
      randomUUID,
    );
    tried.current.set(child.id, request);
    register.mutate({
      ...request,
      code,
      childId: child.id,
      sharingWordingVersion: SHARING_WORDING_VERSION,
    });
  };

  const takesCards = page?.fee?.cardPayments === true;
  useEffect(() => {
    if (registered === null) return;
    router.dismissTo("/(tabs)/kids");
    router.push({
      pathname: "/(tabs)/kids/[childId]",
      params: registered.id
        ? { childId: registered.childId, registered: registered.id }
        : { childId: registered.childId },
    });
    if (takesCards && registered.id) {
      markPayAfterRegister(registered.id);
      router.push({
        pathname: "/(tabs)/kids/[childId]/pay",
        params: {
          childId: registered.childId,
          registrationId: registered.id,
          from: "register",
        },
      });
    }
  }, [registered, router, takesCards]);

  const loaded = query.isSuccess;
  useEffect(() => {
    if (!loaded) return;
    void (async () => {
      if ((await loadPendingInviteEntry())?.kind === "registration") await clearPendingInvite();
    })();
  }, [loaded]);

  // The list opens on its heading; coming back to it, on the row just left.
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  const programRef = useRef<ComponentRef<typeof Text>>(null);
  const rowRefs = useRef(new Map<RowKey, unknown>());
  useFocusWhenReady(headingRef, loaded);
  const came = useRef<View>("list");
  useEffect(() => {
    if (at === "list" && came.current !== "list") {
      const from = came.current === "join" ? "program" : came.current;
      // A refused sign-up: the row that says why, not the last row, which only reads as locked.
      const why = from === "pay" ? list.rows.find((r) => r.state === "missing")?.key : undefined;
      focusNode(rowRefs.current.get(why ?? (from as RowKey)) || headingRef.current);
    }
    // With a child chosen the grade question takes the focus.
    if (at === "program" && came.current !== "program" && !child) focusNode(programRef.current);
    came.current = at;
  }, [at, child, list.rows]);

  const header = (
    <Stack.Screen options={{ headerShown: false, statusBarStyle: "light" as const }} />
  );
  const takesFee = page?.fee?.cardPayments === true;
  const rowName = (row: RowKey) =>
    row === "pay" && !takesFee ? CHECKLIST.rows.register : CHECKLIST.rows[row];

  /** A page behind a row: Back to the list, whose sign-up this is and the count. */
  const pageTop = (open: OpenPage) => (
    <SignUpHeader
      org={open.orgName}
      line={child ? `${child.firstName} · ${open.season.name}` : open.season.name}
      busy={busy}
      onBack={backToList}
      count={CHECKLIST.count(list.done, list.rows.length)}
    />
  );
  const doneFooter = (testID: string, onPress: () => void, loading = false) => (
    <>
      {stopped ? <AlertText message={stopped} testID="page-missing" /> : null}
      <Button
        large
        label={CHECKLIST.done}
        testID={testID}
        loading={loading}
        onPress={() => {
          if (!tooSoon()) onPress();
        }}
      />
    </>
  );

  if (at === "program" && page) {
    return (
      <Screen
        key="program"
        scroll
        headerless
        topColor={home.color.navy}
        header={pageTop(page)}
        footer={doneFooter("register-continue", programDone)}
      >
        {header}
        <Heading ref={programRef} testID="signup-program">
          {CHECKLIST.rows.program}
        </Heading>
        {programWhy ? <AlertText message={programWhy} testID="division-notice" /> : null}
        <SignUpSeason
          page={page}
          slots={slots}
          chosenId={child?.id ?? null}
          onRegister={(c) => {
            setStopped(null);
            setChildId(c.id);
          }}
          onAddChild={() => router.push("/(tabs)/kids/add")}
        />
        {child ? (
          <SignUpDivision
            key={child.id}
            page={page}
            child={child}
            slot={slots.get(child.id)}
            answers={mine}
            onChange={(next) => {
              setStopped(null);
              setProgramNotice((all) => ({ ...all, [child.id]: null }));
              setAnswers((all) => ({ ...all, [child.id]: next }));
            }}
          />
        ) : null}
        {dialog}
      </Screen>
    );
  }

  if (at === "join" && page && child && choice?.division) {
    return (
      <Screen
        key="join"
        scroll
        headerless
        topColor={home.color.navy}
        header={pageTop(page)}
        footerFloats={false}
        footer={
          <>
            <Button
              large
              label={JOIN.join}
              testID="waitlist-join"
              loading={busy}
              onPress={() => {
                if (!tooSoon()) sendJoin();
              }}
            />
            <Button
              variant="secondary"
              label={JOIN.other}
              testID="waitlist-other"
              disabled={busy}
              onPress={() => openRow("program")}
            />
          </>
        }
      >
        {header}
        <JoinWaitlist
          page={page}
          child={child}
          division={choice.division}
          error={join.error}
          onRetry={sendJoin}
        />
        {dialog}
      </Screen>
    );
  }

  if ((at === "contacts" || at === "details") && page && child) {
    const problems = problemsOf(at);
    return (
      <Screen
        key={at}
        scroll
        headerless
        topColor={home.color.navy}
        header={pageTop(page)}
        keyboardPersistTaps
        footerFloats={false}
        footer={
          details ? doneFooter(`${at}-continue`, () => void detailsDone(at), saving) : undefined
        }
      >
        {header}
        {detailsQuery.isError && !details ? (
          <LoadError error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
        ) : null}
        {detailsQuery.isPending ? <Placeholder /> : null}
        {details ? (
          <SignUpDetails
            part={at}
            page={page}
            child={child}
            slot={slots.get(child.id)}
            details={details}
            draft={draft}
            errors={problems.errors}
            seasonErrors={problems.season}
            notice={problems.notice}
            changed={problems.changed}
            onChange={(next) => {
              setStopped(null);
              setDraft(child.id, next);
            }}
          />
        ) : null}
        <ActionError
          error={saveError}
          testID="details-save-error"
          onRetry={() => void detailsDone(at)}
        />
        {dialog}
      </Screen>
    );
  }

  if (at === "papers" && page && child) {
    return (
      <Screen
        key="papers"
        scroll
        headerless
        topColor={home.color.navy}
        header={pageTop(page)}
        keyboardPersistTaps
        footerFloats={false}
        footer={doneFooter("sign-continue", papersDone)}
      >
        {header}
        <SignStep
          key={child.id}
          code={code}
          waivers={waivers}
          childFirstName={child.firstName}
          seasonName={page.season.name}
          orgName={page.orgName}
          papers={childPapers}
          opened={opened}
          notice={signNotice}
          onChange={(kind, next) => {
            setStopped(null);
            setPapers((all) => ({ ...all, [child.id]: { ...all[child.id], [kind]: next } }));
          }}
          onChanged={() => void backToPapers(child.id)}
          onOpened={(fileId) => setOpened((all) => new Set(all).add(fileId))}
        />
        {dialog}
      </Screen>
    );
  }

  if (at === "pay" && page && child && ready) {
    return (
      <Screen
        key="pay"
        scroll
        headerless
        topColor={home.color.navy}
        header={pageTop(page)}
        // Never over the words it agrees to: the button comes after them (037 A3).
        footerFloats={false}
        footer={
          <Button
            large
            label={FORM.submit(child.firstName)}
            testID="register-submit"
            disabled={pickedFor(page, child, mine) === null}
            loading={busy}
            onPress={() => {
              if (!tooSoon()) submit();
            }}
          />
        }
      >
        {header}
        <SignUpCheck
          page={page}
          child={child}
          slot={slots.get(child.id)}
          answers={mine}
          items={ready.items}
          busy={busy}
          error={register.error}
          notice={payNotice}
          onChangeAnswers={() => openRow("program")}
          onRetry={submit}
        />
        {dialog}
      </Screen>
    );
  }

  /** Each row's one line: what is in it, what is missing, or why it is locked. */
  const detailLine = (row: RowKey, state: SignUpListRow["state"]): string => {
    if (row === "pay")
      return state === "locked"
        ? CHECKLIST.finishAbove
        : takesFee
          ? CHECKLIST.payHint
          : CHECKLIST.registerHint;
    if (state === "locked") return CHECKLIST.pickProgramFirst;
    if (row === "program") {
      if (programWhy) return programWhy;
      if (child?.registration) return SIGN_UP.already(child.registration.divisionName);
      if (state === "done" && mine.grade !== null && page && choice)
        return `${gradeLine(mine.grade)} · ${choice.division?.name ?? STEPS.orgChooses(page.orgName)}`;
      if (joining && choice?.division) return JOIN.heading(choice.division.name);
      return child ? CHECKLIST.pickBoth : CHECKLIST.programHint;
    }
    if (row === "papers") {
      if (signNotice) return signNotice;
      const given = waivers.map((w) => ({ w, answer: standing(w, childPapers[w.kind])?.answer }));
      const signed = given.filter((g) => g.answer === "signed").length;
      return state === "done"
        ? CHECKLIST.allSigned(
            signed,
            given.filter((g) => g.answer === "declined").map((g) => PAPER[g.w.kind]),
          )
        : CHECKLIST.signed(signed, waivers.length);
    }
    const problems = problemsOf(row);
    if (problems.refused && problems.notice)
      return problems.notice === DETAILS.fix ? DETAILS.checkItem : problems.notice;
    const s = status[row];
    const hint = row === "contacts" ? CHECKLIST.contactsHint : CHECKLIST.detailsHint;
    if (!details || !s) return hint;
    if (state === "done") {
      const value = (item: "contact_1" | "contact_2") =>
        details.items[item]?.value as { name?: string } | undefined;
      if (row === "contacts")
        return [value("contact_1")?.name, value("contact_2")?.name].filter(Boolean).join(", ");
      const empty = (["doctor", "insurance", "school"] as const).find(
        (i) => questions.includes(i) && !details.items[i] && !hiddenItem(details, i),
      );
      return empty ? CHECKLIST.leftEmpty(ITEM_LABELS[empty]) : CHECKLIST.allIn;
    }
    if (state === "missing") {
      if (s.needed.length > 0)
        return CHECKLIST.missing(
          s.needed.map((i) => CHECKLIST.short[i as keyof typeof CHECKLIST.short]),
        );
      return s.invalid ? CHECKLIST.checkAnswers : CHECKLIST.tapDone;
    }
    return child && visited.has(`${child.id}:${row}`) ? CHECKLIST.tapDone : hint;
  };

  const data = query.data;
  // The list stands while the link is open, and stays when it closes after a child was chosen.
  const listed = data?.state === "open" || (child !== null && page !== null);
  const orgName = listed ? page?.orgName : data && data.state !== "invalid" ? data.orgName : null;
  const rows: SignUpListRow[] = list.rows.map(({ key, state }) => ({
    key,
    state,
    title: rowName(key),
    detail: detailLine(key, state),
  }));
  return (
    <Screen
      key="list"
      scroll
      headerless
      topColor={home.color.navy}
      header={
        <SignUpHeader
          org={orgName ?? null}
          line={listed && page ? CHECKLIST.registration(page.season.name) : null}
          exit={{ label: CHECKLIST.exit, testID: exitTestID, onPress: exit }}
        />
      }
      {...(listed && page
        ? {
            footer: (
              <SignUpListBar
                fee={page.fee}
                label={
                  list.done === 0 && list.next === "program"
                    ? CHECKLIST.start
                    : CHECKLIST.next(rowName(list.next))
                }
                onNext={() => openRow(list.next)}
              />
            ),
          }
        : null)}
    >
      {header}
      {query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.isPending ? <Placeholder /> : null}
      {data?.state === "invalid" && !listed ? (
        <Heading ref={headingRef} testID="signup-invalid">
          {SIGN_UP.invalid}
        </Heading>
      ) : null}
      {(data?.state === "closed" || data?.state === "not_open") && !listed ? (
        <Heading
          ref={headingRef}
          testID={data.state === "closed" ? "signup-closed" : "signup-not-open"}
        >
          {data.state === "closed"
            ? SIGN_UP.closed(data.seasonName)
            : SIGN_UP.notOpen(data.seasonName)}
        </Heading>
      ) : null}
      {data && data.state !== "open" && !listed ? (
        // 046 A7. `dismissTo`: back to a search already under this page, else in this dead page's place.
        <Button
          variant="secondary"
          label={FIND.title}
          testID="signup-find"
          onPress={() => router.dismissTo("/(tabs)/kids/find")}
        />
      ) : null}
      {listed && page ? (
        <SignUpList
          page={page}
          child={child}
          slot={child ? slots.get(child.id) : undefined}
          done={list.done}
          rows={rows}
          headingRef={headingRef}
          rowRef={(key) => (node) => {
            if (node) rowRefs.current.set(key, node);
            else rowRefs.current.delete(key);
          }}
          onOpen={openRow}
        />
      ) : null}
      {dialog}
    </Screen>
  );
}
