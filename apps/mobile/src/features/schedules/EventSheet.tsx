import { dayLabelLong, eventTitle, reasonLabel, timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useFocusWhenReady } from "@/a11y/focus";
import { api, isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { overRoomHref, replyInRoomBelow, useOverRoom } from "@/features/chat/roomBelow";
import { useChatRooms } from "@/features/chat/useChatRooms";
import { isNotFound, LoadError, retryTransient } from "@/features/common/errors";
import { nextUpDay } from "@/features/home/homeEvents";
import { useFamilyEvents } from "@/features/home/useFamilyEvents";
import { unbroken } from "@/features/home/wording";
import { markOpenedFrom, peekOrigin } from "@/features/notices/origin";
import { useOriginBack } from "@/features/notices/useOriginBack";
import {
  Button,
  ChildMark,
  Heading,
  HomeThemeProvider,
  Icon,
  MAX_FONT_SCALE,
  makeStyles,
  Placeholder,
  RouteSheet,
  Row,
  Text,
  useTheme,
} from "@/ui";
import { EventChatSection } from "./EventChatSection";
import {
  canReplyInChat,
  familyEventOf,
  nextAfterCancelled,
  roomHref,
  type SheetChange,
  sheetChanges,
  sheetChildren,
} from "./eventSheetRules";
import { eventRemoved, lostAccess } from "./lostAccess";
import { where } from "./routes";
import { type Scope, scheduleApi } from "./scheduleApi";
import { cachedChildName, eventKey } from "./useTeamSchedule";
import { CANCELLED_WORD, cancelledLine, EVENT, EVENT_SHEET } from "./wording";

type GuardianScope = Extract<Scope, { kind: "guardian" }>;

/** The Anton lines stop growing at 2x; the rest of the sheet grows as text does everywhere, and the sheet scrolls. */
const BIG_MAX_FONT_SCALE = 2;
/** A big word stays on one line at large text: it shrinks to fit rather than break or be cut. */
const BIG = {
  numberOfLines: 1,
  adjustsFontSizeToFit: true,
  maxFontSizeMultiplier: BIG_MAX_FONT_SCALE,
} as const;

const useStyles = makeStyles((t) => ({
  head: { gap: t.space.xs },
  facts: { gap: t.space.sm },
  fact: { gap: t.space.xs },
  // Anton's line box is tall (so nothing clips); the lines round it close up.
  big: { marginVertical: -t.space.md },
  line: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.sm },
  /** An icon beside words that can wrap: it stays on their first line. */
  wrapping: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.sm },
  firstLine: { justifyContent: "center" as const },
  grow: { flex: 1 },
  children: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    columnGap: t.space.lg,
    rowGap: t.space.sm,
  },
  child: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    maxWidth: "100%" as const,
  },
  shrink: { flexShrink: 1 },
}));

/** An icon that grows with the text beside it, centred on the first line of that text. */
function LineIcon({
  name,
  color,
}: {
  name: "move" | "pin";
  color: "onStatusWarning" | "textMuted";
}) {
  const styles = useStyles();
  const t = useTheme();
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const size = Math.round(t.space.lg * Math.min(Math.max(scale, 1), BIG_MAX_FONT_SCALE));
  return (
    <View style={[styles.firstLine, { height: t.type.body.lineHeight * scale, minHeight: size }]}>
      <Icon name={name} color={color} size={size} />
    </View>
  );
}

/** "New place · was Field 1" in amber with its icon; heard in one piece, "New place, was Field 1". */
function ChangeLine({ change, testID }: { change: SheetChange | null; testID: string }) {
  const styles = useStyles();
  if (!change) return null;
  const { headline, was } = change;
  return (
    <View
      accessible
      accessibilityLabel={was === null ? headline : `${headline}, was ${was}`}
      style={styles.wrapping}
      testID={testID}
    >
      <LineIcon name="move" color="onStatusWarning" />
      <View style={styles.grow}>
        <Text variant="label" color="onStatusWarning">
          {headline}
          {was === null ? null : (
            <>
              {" · was "}
              <Text variant="label" color="onStatusWarning" struck>
                {unbroken(was)}
              </Text>
            </>
          )}
        </Text>
      </View>
    </View>
  );
}

/** "Cancelled" where the time was, its reason, and the time that no longer holds. */
function CancelledBlock({
  cancelled,
  startTime,
}: {
  cancelled: { reason: string; reasonText: string | null };
  startTime: string;
}) {
  const styles = useStyles();
  const time = timeLabel(startTime);
  return (
    <View>
      <View accessible accessibilityLabel={cancelledLine(cancelled)} testID="event-cancelled">
        <View style={styles.line}>
          <Icon name="cancelled" color="onStatusDanger" size={home.size.cancelIcon} />
          <View style={styles.grow}>
            <Text variant="display" color="onStatusDanger" caps {...BIG}>
              {CANCELLED_WORD}
            </Text>
          </View>
        </View>
        <Text variant="label" color="onStatusDanger">
          {reasonLabel(cancelled.reason, cancelled.reasonText)}
        </Text>
      </View>
      <Text
        variant="label"
        tone="muted"
        struck
        accessibilityLabel={EVENT_SHEET.wasAt(time)}
        testID="event-when"
      >
        {unbroken(time)}
      </Text>
    </View>
  );
}

/** The big start time: "9:00" with a smaller "AM". */
function BigTime({ startTime }: { startTime: string }) {
  const styles = useStyles();
  const time = timeLabel(startTime);
  const [clock, meridiem] = time.split(" ");
  return (
    <View style={styles.big}>
      <Text variant="time" accessibilityLabel={time} testID="event-when" {...BIG}>
        {clock}
        <Text variant="title" tone="muted" maxFontSizeMultiplier={BIG_MAX_FONT_SCALE}>
          {` ${meridiem}`}
        </Text>
      </Text>
    </View>
  );
}

/**
 * A parent's event as a sheet over the screen it was opened from (030), in the look of Home and Schedule (149): title,
 * `<team> · <season>`, day, the big start time, "Ends", Arrive by, Home or Away, place, notes, each with what changed under it in amber.
 * "Cancelled" stands where the time was, and what no longer holds goes. Then the adult's children on the team, "Reply in the team
 * chat" (only when the adult can see the room; it opens in the same tab and Back returns here) and, on a cancelled event, the team's
 * next one of the same kind. The route is a transparent modal, so closing is `router.back()` and nothing under it moves.
 * What `EventPage` did for a guardian stays: the title takes focus when the event is there; a 404 is lost access (announced, then
 * the stack's root); a 410 is "removed from the schedule"; a failed load shows Try again. Opened from a notice, closing goes to
 * Activity (`useOriginBack`).
 */
export function EventSheet(props: { scope: GuardianScope; eventId: string }) {
  // Outside the sheet's frame, so the frame and the chat section are drawn in this look too.
  return (
    <HomeThemeProvider>
      <EventSheetContent {...props} />
    </HomeThemeProvider>
  );
}

function EventSheetContent({ scope, eventId }: { scope: GuardianScope; eventId: string }) {
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Read before `useOriginBack` takes it: a swap to the next event opens a new sheet, which must find it again.
  const [origin] = useState(() => peekOrigin(scope.teamId));
  useOriginBack(scope.teamId);
  const query = useQuery({
    queryKey: eventKey(scope, eventId),
    queryFn: () => scheduleApi.event(scope, eventId),
    retry: retryTransient,
  });
  useRefreshOnFocus(query.refetch);
  const data = query.data;
  const e = data?.event;

  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useFocusWhenReady(titleRef, e !== undefined);

  const kids = useQuery({ queryKey: queryKeys.children, queryFn: api.listChildren });
  const { events } = useFamilyEvents();
  const rooms = useChatRooms();

  const leaving = useRef(false);
  const names = { team: data?.team.name, org: data?.org.name };
  const lostRef = useRef(names);
  lostRef.current = {
    ...lostRef.current,
    ...Object.fromEntries(Object.entries(names).filter(([, v]) => v !== undefined)),
  };
  const overRoom = useOverRoom();
  const goneNow = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    lostAccess(scope, { ...lostRef.current, child: cachedChildName(queryClient, scope) }, "root");
  }, [scope, queryClient]);
  useEffect(() => {
    if (isNotFound(query.error)) goneNow();
  }, [query.error, goneNow]);
  useEffect(() => {
    if (isApiError(query.error, "gone") && !leaving.current) {
      leaving.current = true;
      eventRemoved(scope, overRoom);
    }
  }, [query.error, scope, overRoom]);

  const slots = useMemo(
    () => new Map((kids.data?.children ?? []).map((k) => [k.id, k.colorSlot])),
    [kids.data],
  );
  const scopeKid = kids.data?.children.find((k) => k.id === scope.childId);
  const scopeChild = scopeKid
    ? { id: scopeKid.id, name: scopeKid.preferredName ?? scopeKid.firstName }
    : undefined;
  const shown = sheetChildren(familyEventOf(events, eventId), scopeChild, slots);
  const next = e ? nextAfterCancelled(events, e, scope.teamId) : undefined;
  // Opened from the room's Next strip (035): the room is right under this sheet, so replying goes back to it.
  const reply = canReplyInChat(rooms.data, scope.teamId);
  const changes = e ? sheetChanges(e) : undefined;

  return (
    <RouteSheet testID="event-sheet">
      {query.isError && !isNotFound(query.error) && !isApiError(query.error, "gone") ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.isPending ? <Placeholder /> : null}
      {data && e && changes ? (
        <>
          <View style={styles.head}>
            <Heading
              ref={titleRef}
              caps
              accessibilityLabel={eventTitle(e)}
              maxFontSizeMultiplier={BIG_MAX_FONT_SCALE}
              testID="event-title"
            >
              {eventTitle(e)}
            </Heading>
            <Text tone="muted" testID="event-team-line">
              {EVENT.teamLine(data.team.name, data.season.name)}
            </Text>
          </View>
          <View style={styles.facts}>
            <View style={styles.fact}>
              <Text variant="label" testID="event-day">
                {dayLabelLong(e.date)}
              </Text>
              {e.cancelled ? (
                <CancelledBlock cancelled={e.cancelled} startTime={e.startTime} />
              ) : (
                <>
                  <BigTime startTime={e.startTime} />
                  <ChangeLine change={changes.time} testID="event-changed" />
                  <Text testID="event-ends">{EVENT_SHEET.ends(timeLabel(e.endTime))}</Text>
                  <ChangeLine change={changes.end} testID="event-changed-end" />
                </>
              )}
            </View>
            {!e.cancelled && (e.arriveTime || changes.arrive) ? (
              <View style={styles.fact}>
                {e.arriveTime ? (
                  <Text strong testID="event-arrive">
                    {EVENT.arrive(timeLabel(e.arriveTime))}
                  </Text>
                ) : null}
                <ChangeLine change={changes.arrive} testID="event-changed-arrive" />
              </View>
            ) : null}
            {e.homeAway ? (
              <Text testID="event-homeaway">{e.homeAway === "home" ? EVENT.home : EVENT.away}</Text>
            ) : null}
            {e.cancelled ? null : (
              <View style={styles.fact}>
                <View style={styles.wrapping}>
                  <LineIcon name="pin" color="textMuted" />
                  <View style={styles.grow}>
                    <Text strong testID="event-location">
                      {e.location}
                    </Text>
                  </View>
                </View>
                <ChangeLine change={changes.place} testID="event-changed-place" />
              </View>
            )}
            {e.notes ? <Text testID="event-notes">{e.notes}</Text> : null}
          </View>
          {shown.length > 0 ? (
            <View style={styles.children} testID="event-children">
              {shown.map((c) => (
                <View key={c.id} style={styles.child} accessible testID={`event-child-${c.id}`}>
                  {c.colorSlot === null ? null : (
                    <ChildMark
                      name={c.name}
                      colorSlot={c.colorSlot}
                      size={home.size.mark}
                      shaped
                      grows
                    />
                  )}
                  <View style={styles.shrink}>
                    <Text variant="label">{c.name}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          <EventChatSection
            scope={scope}
            event={{ id: e.id, kind: e.kind, date: e.date }}
            teamName={data.team.name}
          />
          {reply ? (
            <Button
              label={EVENT_SHEET.reply}
              testID="event-reply"
              onPress={() => {
                const about = { id: e.id, kind: e.kind, date: e.date };
                if (overRoom) replyInRoomBelow(scope.teamId, about);
                else router.push(roomHref(scope.stack, scope.teamId, about) as never);
              }}
            />
          ) : null}
          {next ? (
            <Row
              eyebrow={{ text: EVENT_SHEET.next(next.kind), testID: "event-next-label" }}
              title={EVENT_SHEET.nextWhen(nextUpDay(next), timeLabel(next.startTime))}
              accessibilityLabel={`${EVENT_SHEET.next(next.kind)}, ${EVENT_SHEET.nextWhen(nextUpDay(next), timeLabel(next.startTime))}`}
              testID="event-next"
              onPress={() => {
                if (origin) markOpenedFrom(scope.teamId, origin);
                const to = where.event(scope, next.id);
                router.replace((overRoom ? overRoomHref(to) : to) as never);
              }}
            />
          ) : null}
        </>
      ) : null}
    </RouteSheet>
  );
}
