import { weekdayName } from "@sm/domain";
import { home } from "@sm/theme";
import { useQuery } from "@tanstack/react-query";
import { Stack, useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { type ComponentRef, useCallback, useMemo, useRef } from "react";
import type { ScrollView } from "react-native";
import { View } from "react-native";
import { useFocusWhenReady } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { setGoneNotice, useGoneNotice } from "@/features/admin/goneNotice";
import { LoadError } from "@/features/common/errors";
import { markOpenedFrom } from "@/features/notices/origin";
import { SCHEDULE_EMPTY_BODY } from "@/features/schedules/wording";
import {
  EmptyState,
  type Heading,
  HomeThemeProvider,
  Icon,
  makeStyles,
  Banner as NoticeBanner,
  Placeholder,
  Screen,
  Tappable,
  Text,
} from "@/ui";
import type { FamilyEvent } from "./familyApi";
import { HomeHeader } from "./HomeHeader";
import { HomeRow } from "./HomeRow";
import { HomeSection, useHomeCardStyles } from "./HomeSection";
import {
  allCaughtUp,
  changesOf,
  comingUpOf,
  fillTarget,
  followingOf,
  nextUpOf,
} from "./homeEvents";
import { NeedsYou } from "./NeedsYou";
import { NextUpCard } from "./NextUpCard";
import { eventTarget } from "./openEvent";
import { useFamilyEvents } from "./useFamilyEvents";
import { useNeedsYou } from "./useNeedsYou";
import { useOpeners } from "./useOpeners";
import { HOME, isoOfDate } from "./wording";

const useStyles = makeStyles((t) => ({
  sections: { gap: t.space.sm },
  part: { gap: t.space.md },
  caughtUp: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    paddingHorizontal: t.space.xs,
    paddingTop: t.space.sm,
  },
  grow: { flex: 1 },
  link: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    alignSelf: "flex-end" as const,
  },
}));

/** Initials of the adult: first letters of the first and last name. */
function initialsOf(p: { firstName: string; lastName: string } | null | undefined): string {
  if (!p) return "";
  return `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
}

/**
 * Home, the landing screen (060): the navy header, one big Next up card, Changes, To do, Coming up and Full schedule. An
 * empty section is not drawn; with no changes and nothing to do, one "all caught up" line. Each fact shows once. Each part
 * loads on its own and fails on its own. Focus opens on the heading; Back from an event or an account page returns focus to
 * what opened it. A second press of the Home tab scrolls to the top.
 */
export function HomeScreen() {
  return (
    <HomeThemeProvider>
      <Home />
    </HomeThemeProvider>
  );
}

function Home() {
  const router = useRouter();
  const styles = useStyles();
  const card = useHomeCardStyles();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useFocusWhenReady(titleRef, true);
  const { refFor, opened } = useOpeners(titleRef);

  const kidsRead = useQuery({ queryKey: queryKeys.children, queryFn: api.listChildren });
  const slots = useMemo(
    () => new Map((kidsRead.data?.children ?? []).map((k) => [k.id, k.colorSlot])),
    [kidsRead.data],
  );
  const { query, events, incomplete } = useFamilyEvents({ fillThrough: fillTarget });
  const needs = useNeedsYou();
  const me = useQuery({ queryKey: queryKeys.me, queryFn: api.me });
  const isAdmin = (me.data?.admin.orgCount ?? 0) + (me.data?.admin.leagueCount ?? 0) > 0;
  const goneNotice = useGoneNotice();
  // The "no longer ..." message stays until Home loses focus, as on Family.
  useFocusEffect(useCallback(() => () => setGoneNotice(null), []));
  const { refetch } = query;
  useRefreshOnFocus(refetch);

  const next = nextUpOf(events);
  const following = followingOf(events, next);
  const changes = changesOf(events, next);
  const coming = comingUpOf(events, next);
  const loaded = query.data !== undefined;
  const loading = !loaded && !query.isError;
  const caughtUp =
    !query.isError &&
    !incomplete &&
    allCaughtUp(next, changes, needs.isError ? undefined : needs.data?.items.length);

  const open = (id: string, e: FamilyEvent) => {
    opened(id);
    router.push(eventTarget(e, "home") as never);
  };

  const rows = (list: FamilyEvent[]) => (
    <View style={card.card}>
      {list.map((e, i) => (
        <HomeRow
          key={e.id}
          event={e}
          first={i === 0}
          slots={slots}
          testID={`home-week-row-${e.id}`}
          rowRef={refFor(`home-week-row-${e.id}`)}
          onPress={() => open(`home-week-row-${e.id}`, e)}
        />
      ))}
    </View>
  );

  const fullSchedule =
    loaded && events.length > 0 ? (
      <Tappable
        label={HOME.fullSchedule}
        role="link"
        // Switch tabs (NAVIGATE pushes a second copy when Schedule's stack is deeper than its root), then pop that stack to its root.
        onPress={() => {
          router.navigate("/(tabs)/schedule");
          router.dismissAll();
        }}
        testID="home-full-schedule"
      >
        <View style={styles.link}>
          <Text variant="label" color="onStatusInfo" importantForAccessibility="no">
            {HOME.fullSchedule}
          </Text>
          <Icon name="chevron" color="onStatusInfo" small />
        </View>
      </Tappable>
    ) : null;

  return (
    <Screen
      scroll
      scrollRef={scrollRef}
      headerless
      // The same navy as the header bar under it.
      topColor={home.color.navy}
      header={
        <HomeHeader
          title={weekdayName(isoOfDate(new Date()))}
          titleRef={titleRef}
          initials={initialsOf(me.data?.profile)}
          avatarRef={refFor("home-avatar")}
          bellRef={refFor("home-bell")}
          adminRef={refFor("home-admin")}
          onAdmin={
            isAdmin
              ? () => {
                  opened("home-admin");
                  // Switch tabs, then pop that stack: admin mode always opens on Season.
                  router.navigate("/(tabs)/admin");
                  router.dismissAll();
                }
              : undefined
          }
          onAccount={() => {
            opened("home-avatar");
            router.push("/(tabs)/home/account");
          }}
          onActivity={() => {
            opened("home-bell");
            router.push("/(tabs)/home/activity");
          }}
        />
      }
    >
      {/* The clock reads light over the navy header. A screen option: iOS takes the style from the screen in front. */}
      <Stack.Screen options={{ statusBarStyle: "light" }} />
      <View style={styles.sections}>
        {goneNotice ? <NoticeBanner kind="info" message={goneNotice} /> : null}
        <View testID="home-next" style={styles.part}>
          {query.isError ? (
            <LoadError
              error={query.error}
              onRetry={() =>
                void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
              }
            />
          ) : null}
          {loading ? <Placeholder kind="card" /> : null}
          {loaded && next ? (
            <NextUpCard
              ref={refFor("home-next-card")}
              followingRef={refFor("home-next-following")}
              event={next}
              following={following}
              slots={slots}
              onPress={() => open("home-next-card", next)}
              onFollowing={() => following && open("home-next-following", following)}
            />
          ) : null}
          {/* The same words with or without children: children are added from Family only (042). */}
          {loaded && !next ? (
            <EmptyState
              testID="home-next-empty"
              title={HOME.nothingScheduled}
              body={SCHEDULE_EMPTY_BODY}
            />
          ) : null}
        </View>
        {caughtUp ? (
          <View style={styles.caughtUp} testID="home-caught-up">
            <Icon name="check" color="accent" />
            <View style={styles.grow}>
              <Text variant="label">{HOME.caughtUp}</Text>
            </View>
          </View>
        ) : null}
        {changes.length > 0 ? (
          <HomeSection testID="home-changes" title={HOME.changes} count={changes.length}>
            {rows(changes)}
          </HomeSection>
        ) : null}
        <NeedsYou
          query={needs}
          refFor={refFor}
          onAct={(item, openerId) => {
            opened(openerId);
            // Today's pages, in the Family stack as from Activity or a link (016 navigation contract); Back returns here.
            markOpenedFrom(item.code, "home");
            router.push(
              { pathname: "/(tabs)/kids/sign-up", params: { c: item.code } },
              { withAnchor: true },
            );
          }}
        />
        {loading || coming.length > 0 ? (
          <HomeSection testID="home-week" title={HOME.comingUp} link={fullSchedule}>
            {loading ? <Placeholder rows={2} /> : rows(coming)}
          </HomeSection>
        ) : (
          fullSchedule
        )}
      </View>
    </Screen>
  );
}
