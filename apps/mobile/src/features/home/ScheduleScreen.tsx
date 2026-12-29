import { dayLabel } from "@sm/domain";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useMemo, useRef } from "react";
import { SectionList, View } from "react-native";
import { announce } from "@/a11y/announce";
import { useFocusWhenReady } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { setGoneNotice, useGoneNotice } from "@/features/admin/goneNotice";
import { LoadError } from "@/features/common/errors";
import { SCHEDULE_EMPTY_BODY } from "@/features/schedules/wording";
import {
  Button,
  EmptyState,
  Heading,
  HomeThemeProvider,
  makeStyles,
  Banner as NoticeBanner,
  Placeholder,
  Screen,
  Text,
  ThemeProvider,
  useFrameInsets,
  useTheme,
} from "@/ui";
import { AddToCalendar } from "./AddToCalendar";
import { ChildKey } from "./ChildKey";
import type { FamilyEvent } from "./familyApi";
import { ModeSwitch } from "./ModeSwitch";
import { MonthBar } from "./MonthBar";
import { MonthDay } from "./MonthDay";
import { MonthView } from "./MonthView";
import { addMonths, type DayContents, dayContents, lastDay, monthHeading, monthOf } from "./month";
import { eventTarget } from "./openEvent";
import { calendarSupported } from "./phoneCalendar";
import { ScheduleRow } from "./ScheduleRow";
import { type Day, daysOf, handOverMonth, listEnd } from "./scheduleWeeks";
import { useFamilyEvents } from "./useFamilyEvents";
import { useOpeners } from "./useOpeners";
import { useScheduleView } from "./useScheduleView";
import { HOME, isoOfDate, SCHEDULE_VIEW } from "./wording";

type DaySection = { date: string; data: FamilyEvent[] };
const NO_SECTIONS: DaySection[] = [];

/** Each day of `month` from `today` on with events: what the grid shows for it (marks, game, all cancelled). */
function contentsOf(
  events: readonly FamilyEvent[],
  month: string,
  today: string,
  slots: ReadonlyMap<string, number>,
  childId: string | null,
): Map<string, DayContents> {
  const byDay = new Map<string, FamilyEvent[]>();
  for (const e of events) {
    // Days before the phone's today are not buttons: an event still dated on one (another zone's evening) shows nothing.
    if (monthOf(e.date) !== month || e.date < today) continue;
    byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  }
  const out = new Map<string, DayContents>();
  for (const [date, list] of byDay) {
    const c = dayContents(list, slots, childId);
    if (c) out.set(date, c);
  }
  return out;
}

/** A page of the server is 50 events: render that many cells at once, so a first page needs no second pass (a list cell is a day heading or a row). */
const FIRST_RENDER = 100;
/** › stops this many months after today's (spec US1 AS-5). */
const MONTHS_AHEAD = 12;

const useStyles = makeStyles((t) => ({
  // The page colour on the list itself, so pulling past either end shows it (the frame, 027).
  list: { flex: 1, backgroundColor: t.color.background },
  content: {
    flexGrow: 1,
    width: "100%" as const,
    maxWidth: t.layout.maxContentWidth,
    alignSelf: "center" as const,
    paddingHorizontal: t.space.lg,
    paddingVertical: t.space.lg,
  },
  head: { gap: t.space.md, paddingBottom: t.space.md },
  titleRow: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    columnGap: t.space.md,
    rowGap: t.space.xs,
  },
  title: { flexGrow: 1 },
  day: { gap: t.space.sm },
  foot: { gap: t.space.md },
  days: { gap: t.space.md },
}));

/** "Today Sat, Oct 17", "Tue, Oct 20". */
function DayHeading({ date, today }: { date: string; today: string }) {
  const day = dayLabel(date);
  if (date !== today)
    return (
      <Heading level="heading" caps>
        {day}
      </Heading>
    );
  return (
    <Heading level="heading" caps accessibilityLabel={`${SCHEDULE_VIEW.today}, ${day}`}>
      <Text variant="heading" caps color="onStatusInfo">
        {SCHEDULE_VIEW.today}
      </Text>
      {` ${day}`}
    </Heading>
  );
}

/**
 * The Schedule tab (015 US2; 017 US1; look 145): the heading, a List / Month switch, the child key, then either the next 4 weeks'
 * events under day headings or a month grid with the chosen day's rows under it. The grid and its rows keep direction G until their
 * own brief (117c). One list serves both modes, so the heading, switch, key and grid stay mounted when a control changes them and focus stays on the control (017 plan D10). A row opens
 * the event page over this tab; Back returns to the same list instance with the same mode, month and day, and focus goes to the row.
 */
export function ScheduleScreen() {
  return (
    <HomeThemeProvider>
      <Schedule />
    </HomeThemeProvider>
  );
}

function Schedule() {
  const styles = useStyles();
  const t = useTheme();
  const insets = useFrameInsets();
  const router = useRouter();
  const today = isoOfDate(new Date());
  const view = useScheduleView(today);
  const listRef = useRef<ComponentRef<typeof SectionList<FamilyEvent, DaySection>>>(null);
  // react-navigation's `useScrollToTop` has no typing for a RN 0.88 SectionList ref, but it drives any `{ scrollTo }`: this hands it the
  // list's own scroll responder, so a second press of the Schedule tab scrolls the list to the top.
  const topRef = useMemo(
    () => ({
      current: {
        scrollTo: (o: { x?: number; y?: number; animated?: boolean }) =>
          listRef.current?.getScrollResponder()?.scrollTo(o),
      },
    }),
    [],
  );
  useScrollToTop(topRef);
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useFocusWhenReady(titleRef, true);
  const { refFor, opened } = useOpeners(titleRef);
  const goneNotice = useGoneNotice();
  useFocusEffect(useCallback(() => () => setGoneNotice(null), []));

  // The children, for the filter and "No children yet" (017 plan D11): the Family list's own read.
  const kidsQuery = useQuery({ queryKey: queryKeys.children, queryFn: api.listChildren });
  useRefreshOnFocus(kidsQuery.refetch);
  const kids = kidsQuery.data?.children;
  const chips = kids !== undefined && kids.length >= 2;
  // A chosen child no longer in the list (or chips gone): All (spec Edge cases).
  const childId = chips && kids.some((k) => k.id === view.childId) ? view.childId : null;
  const { setChild } = view;
  const slots = useMemo(() => new Map((kids ?? []).map((k) => [k.id, k.colorSlot])), [kids]);
  useEffect(() => {
    if (kids !== undefined && view.childId !== null && childId === null) setChild(null);
  }, [kids, view.childId, childId, setChild]);

  const month = view.mode === "month";
  const matches = useCallback(
    (e: FamilyEvent) => childId === null || e.children.some((c) => c.id === childId),
    [childId],
  );
  // Month reads pages until the shown month is whole; List until its 4 weeks are (no paging on scroll).
  const {
    query,
    events: all,
    filling,
    incomplete,
  } = useFamilyEvents({ fillThrough: month ? lastDay(view.month) : listEnd(today) });
  const mine = useMemo(() => all.filter(matches), [all, matches]);
  const days = useMemo<Day[]>(() => (month ? [] : daysOf(mine, today)), [month, mine, today]);
  // US2 AS-1: List's "these" are the not cancelled events the list shows; Month's, the shown month's from today on.
  const toAdd = useMemo(
    () =>
      month
        ? mine.filter(
            (e) => e.cancelled === null && monthOf(e.date) === view.month && e.date >= today,
          )
        : days.flatMap((d) => d.events).filter((e) => e.cancelled === null),
    [mine, month, view.month, today, days],
  );
  const { refetch, fetchNextPage, isFetchNextPageError } = query;
  useRefreshOnFocus(refetch);
  const loaded = query.data !== undefined;

  // Month: the shown month's marks, and the chosen day (null = the first day from today with an event, once loaded).
  const contents = useMemo(
    () => contentsOf(mine, view.month, today, slots, childId),
    [mine, view.month, today, slots, childId],
  );
  const firstDay = useMemo(
    () => [...contents.keys()].filter((d) => d >= today).sort()[0] ?? null,
    [contents, today],
  );
  const chosenDay = view.day ?? (incomplete ? null : firstDay);
  const dayRows = useMemo(
    () => (chosenDay === null ? [] : mine.filter((e) => e.date === chosenDay)),
    [mine, chosenDay],
  );
  const thisMonth = monthOf(today);
  const thisYear = Number(today.slice(0, 4));
  const lastMonth = addMonths(thisMonth, MONTHS_AHEAD);
  const goMonth = (n: number) => {
    const next = addMonths(view.month, n);
    view.setMonth(next);
    announce(monthHeading(next, thisYear));
  };

  const none = loaded && days.length === 0 && !incomplete;

  const open = (e: FamilyEvent) => {
    opened(rowId(e));
    router.push(eventTarget(e, "schedule", childId) as never);
  };
  const rowId = (e: FamilyEvent) => (month ? `schedule-month-row-${e.id}` : `schedule-row-${e.id}`);

  const listFooter = (
    <>
      {(!loaded && !query.isError) || filling ? <Placeholder rows={3} /> : null}
      {days.length > 0 ? (
        <View style={styles.days}>
          {days.map((d) => (
            <View key={d.date} style={styles.day} testID={`schedule-day-${d.date}`}>
              <DayHeading date={d.date} today={today} />
              {d.events.map((e) => (
                <ScheduleRow
                  key={e.id}
                  event={e}
                  marks={chips}
                  slots={slots}
                  rowRef={refFor(rowId(e))}
                  testID={rowId(e)}
                  onPress={() => open(e)}
                />
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {loaded && !incomplete ? (
        <Button
          label={SCHEDULE_VIEW.seeMoreInMonth}
          variant="secondary"
          onPress={() => view.openMonth(handOverMonth(today))}
          testID="schedule-see-more"
        />
      ) : null}
      {/* The same words with or without children: children are added from Family only (042). */}
      {none ? (
        <EmptyState
          testID="schedule-empty"
          title={SCHEDULE_VIEW.nothingInWeeks}
          body={SCHEDULE_EMPTY_BODY}
        />
      ) : null}
    </>
  );
  const footer = (
    <View style={styles.foot}>
      {isFetchNextPageError ? (
        <LoadError error={query.error} onRetry={() => void fetchNextPage()} />
      ) : null}
      {month ? (
        <MonthDay
          day={chosenDay}
          rows={dayRows}
          empty={contents.size === 0}
          loading={!loaded && !query.isError}
          filling={filling && !isFetchNextPageError}
          known={loaded && !incomplete}
          slots={slots}
          refFor={(e) => refFor(rowId(e))}
          rowId={rowId}
          onOpen={open}
        />
      ) : (
        listFooter
      )}
    </View>
  );

  return (
    <Screen testID="schedule" headerless fill>
      <SectionList<FamilyEvent, DaySection>
        ref={listRef}
        style={styles.list}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: t.space.lg + insets.contentBottom },
        ]}
        sections={NO_SECTIONS}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        initialNumToRender={FIRST_RENDER}
        ListHeaderComponent={
          <View style={styles.head}>
            <View style={styles.titleRow}>
              <View style={styles.title}>
                <Heading
                  ref={titleRef}
                  level="title"
                  caps
                  maxFontSizeMultiplier={2}
                  testID="schedule-title"
                >
                  {HOME.scheduleHeading}
                </Heading>
              </View>
              <ModeSwitch mode={view.mode} onMode={view.setMode} />
            </View>
            {goneNotice ? <NoticeBanner kind="info" message={goneNotice} /> : null}
            {/* A failed first read or refresh: above the list, so cached rows stay under it (014); a failed next page shows at the end. */}
            {query.isError && !isFetchNextPageError ? (
              <LoadError error={query.error} onRetry={() => void refetch()} />
            ) : null}
            {chips ? <ChildKey kids={kids} chosen={childId} onChoose={setChild} /> : null}
            {/* US2: iOS 17+ only (ADR 0022); in Month only once the month is whole (spec US2 AS-2). */}
            {loaded && calendarSupported() && !incomplete ? (
              <AddToCalendar events={toAdd} complete failed={isFetchNextPageError} />
            ) : null}
            {month ? (
              <ThemeProvider>
                <MonthBar
                  heading={monthHeading(view.month, thisYear)}
                  onPrevious={view.month > thisMonth ? () => goMonth(-1) : undefined}
                  onNext={view.month < lastMonth ? () => goMonth(1) : undefined}
                />
                <MonthView
                  month={view.month}
                  today={today}
                  day={chosenDay}
                  contents={contents}
                  onDay={view.setDay}
                />
              </ThemeProvider>
            ) : null}
          </View>
        }
        renderSectionHeader={() => null}
        renderItem={() => null}
        ListFooterComponent={footer}
      />
    </Screen>
  );
}
