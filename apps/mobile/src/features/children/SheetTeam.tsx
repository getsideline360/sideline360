import type { ChildDetail, ChildRegistration } from "@sm/contracts";
import { eventTitle } from "@sm/domain";
import { home } from "@sm/theme";
import { type ComponentRef, createRef, type ReactNode, type RefObject, useRef } from "react";
import { View } from "react-native";
import { focusNode } from "@/a11y/focus";
import { isApiError } from "@/api/client";
import { FIND } from "@/features/clubs/wording";
import { LoadError } from "@/features/common/errors";
import { ChildFeeLine } from "@/features/fees/ChildFeeLine";
import { HomeSection, useHomeCardStyles } from "@/features/home/HomeSection";
import { useNeedsYou } from "@/features/home/useNeedsYou";
import { arriveLine, dateTile, whenLine as timeLine } from "@/features/home/wording";
import type { useChildRegistrations } from "@/features/registration/useRegistrationQueries";
import { SEASONS } from "@/features/registration/wording";
import { useChildSchedules } from "@/features/schedules/NextBox";
import { type Where, where } from "@/features/schedules/routes";
import { cancelledLine } from "@/features/schedules/wording";
import { ChildWaitlist } from "@/features/waitlist/ChildWaitlist";
import {
  Button,
  type Heading,
  Icon,
  type IconName,
  makeStyles,
  Placeholder,
  Tappable,
  Text,
} from "@/ui";
import { ChildSignUps, useChildSignUps } from "./ChildSignUps";
import { CHILD_PAGE, thenLine, whenLine } from "./wording";

/** Opens `href` over the child sheet and remembers `opener`, so Back returns focus to it (the sheet owns `useReturnFocus`). */
export type Go = (opener: RefObject<unknown>, href: Where | string) => void;

/** One line of a card on the sheet: an icon tile, the words, then a button or a chevron. At large text they wrap. */
export const useRowStyles = makeStyles((t) => ({
  sections: { gap: t.space.sm },
  row: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    padding: t.space.md,
  },
  tile: {
    minWidth: home.size.dateTile,
    minHeight: home.size.dateTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    padding: t.space.xs,
  },
  // Anton's line box is tall (so nothing clips); the tile closes up round the figure.
  day: { marginTop: -t.space.sm, marginBottom: -t.space.xs },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: home.size.rowText, gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
  padded: { padding: t.space.md, gap: t.space.sm },
}));

export function IconTile({ name }: { name: IconName }) {
  const styles = useRowStyles();
  return (
    <View style={styles.tile}>
      <Icon name={name} color="onStatusInfo" />
    </View>
  );
}

type Item = NonNullable<ReturnType<typeof useChildSchedules>["data"]>["items"][number];
type Next = NonNullable<Item["next"]>;

/** What a screen reader hears for the next event: when, team and title, place, arrive time, the cancellation and what comes then. */
function nextLabel(item: Item, e: Next): string {
  return [
    CHILD_PAGE.nextUp,
    whenLine(e),
    `${item.team.name} · ${eventTitle(e)}`,
    e.location,
    e.arriveTime ? arriveLine(e.arriveTime) : null,
    e.cancelled ? cancelledLine(e.cancelled) : null,
    e.cancelled && item.nextOpen ? thenLine(item.nextOpen) : null,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");
}

/** The team's next event: date tile, what it is, when and where. A cancelled one is struck and says so. A tap opens its page. */
function NextRow({ childId, item, go }: { childId: string; item: Item; go: Go }) {
  const styles = useRowStyles();
  const card = useHomeCardStyles();
  const ref = useRef<ComponentRef<typeof Tappable>>(null);
  const e = item.next;
  if (!e)
    return (
      <View style={[styles.row, card.divider]}>
        <Text variant="caption" tone="muted" testID="child-next-empty">
          {CHILD_PAGE.nothingScheduled}
        </Text>
      </View>
    );
  const tile = dateTile(e.date);
  const hide = { importantForAccessibility: "no", maxFontSizeMultiplier: 2 } as const;
  return (
    <View style={card.divider}>
      <Tappable
        ref={ref}
        label={nextLabel(item, e)}
        onPress={() =>
          go(ref, where.event({ kind: "guardian", childId, teamId: item.team.id }, e.id))
        }
        testID="child-next-card"
      >
        <View style={styles.row}>
          <View style={styles.tile}>
            <Text variant="caption" strong color="onStatusInfo" {...hide}>
              {tile.month}
            </Text>
            <View style={styles.day}>
              <Text variant="heading" {...hide}>
                {tile.day}
              </Text>
            </View>
          </View>
          <View style={styles.text}>
            <Text variant="label" struck={e.cancelled !== null} {...hide}>
              {eventTitle(e)}
            </Text>
            {e.cancelled ? (
              <View style={styles.status}>
                <Icon name="cancelled" color="onStatusDanger" small />
                <View style={styles.grow}>
                  <Text variant="caption" strong color="onStatusDanger" {...hide}>
                    {cancelledLine(e.cancelled)}
                  </Text>
                </View>
              </View>
            ) : null}
            <Text variant="caption" tone="muted" {...hide}>
              {e.cancelled
                ? timeLine({ ...e, arriveTime: null })
                : `${timeLine(e)} · ${e.location}`}
            </Text>
            {e.cancelled && item.nextOpen ? (
              <Text variant="caption" tone="muted" testID="child-next-then" {...hide}>
                {thenLine(item.nextOpen)}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron" tone="muted" />
        </View>
      </Tappable>
    </View>
  );
}

type ButtonRef = RefObject<ComponentRef<typeof Button> | null>;
type ViewRef = RefObject<ComponentRef<typeof View> | null>;

function refIn<T>(map: Map<string, RefObject<T | null>>, key: string): RefObject<T | null> {
  let ref = map.get(key);
  if (!ref) {
    ref = createRef<T>();
    map.set(key, ref);
  }
  return ref;
}

/**
 * Team on the child sheet (119b A6; 009 FR-016, 013, 050, 018 FR-007). A card per active registration, newest season first: the
 * team (or "Team not assigned yet"), season, org, division and coaches; the fee with Pay; the team's next event. Then the places in
 * line, the open sign-ups naming this child, and, with none of these, "Not signed up for a season yet." with "Find a club or
 * league". Withdraw is on More options.
 */
export function SheetTeam({
  child,
  registrations,
  go,
  openPay,
}: {
  child: ChildDetail;
  registrations: ReturnType<typeof useChildRegistrations>;
  go: Go;
  /**
   * 013: opens the pay step for a registration, remembering `opener` (focus returns to it on Back: the row's Pay button, or its fee
   * line once the Pay button is gone because the fee is paid).
   */
  openPay: (opener: RefObject<unknown>, registrationId: string) => void;
}) {
  const styles = useRowStyles();
  const card = useHomeCardStyles();
  const headingRef = useRef<ComponentRef<typeof Heading>>(null);
  const findRef = useRef<ComponentRef<typeof Button>>(null);
  const payButtons = useRef(new Map<string, ButtonRef>()).current;
  const feeLines = useRef(new Map<string, ViewRef>()).current;
  const schedules = useChildSchedules(child.id);
  const signUps = useChildSignUps(child.id);
  // 046 A7: "Find a club or league" waits until the offers have been read.
  const offers = useNeedsYou();
  // A 404 (no longer my child) is the query client's to handle: nothing here.
  if (registrations.isError && isApiError(registrations.error, "not_found")) return null;
  const items: readonly ChildRegistration[] = registrations.data?.items ?? [];
  const waiting = registrations.data?.waitlist ?? [];
  const signUpPage = (opener: RefObject<unknown>, code: string) =>
    go(opener, { pathname: "/(tabs)/kids/sign-up", params: { c: code } });
  let after: ReactNode = null;
  if (registrations.isSuccess && items.length === 0 && waiting.length === 0 && signUps.length === 0)
    after = (
      <View style={[card.card, styles.padded]}>
        <Text tone="muted" testID="child-seasons-none">
          {SEASONS.none}
        </Text>
        {offers.isPending ? null : (
          <Button
            ref={findRef}
            variant="secondary"
            label={FIND.title}
            testID="child-seasons-find"
            onPress={() => go(findRef, "/(tabs)/kids/find")}
          />
        )}
      </View>
    );
  return (
    <HomeSection
      title={CHILD_PAGE.team}
      testID="child-seasons-card"
      headingTestID="child-seasons-heading"
      headingRef={headingRef}
    >
      <View style={styles.sections}>
        {registrations.isError ? (
          <LoadError error={registrations.error} onRetry={() => void registrations.refetch()} />
        ) : null}
        {registrations.isPending && registrations.fetchStatus !== "idle" ? (
          <Placeholder rows={1} />
        ) : null}
        {schedules.isError ? (
          <LoadError error={schedules.error} onRetry={() => void schedules.refetch()} />
        ) : null}
        {/* 119b A9: with the sign-ups unread, the next events still show. */}
        {registrations.isError && !registrations.data
          ? schedules.data?.items.map((s) => (
              <View key={s.registrationId} style={card.card}>
                <View style={styles.row}>
                  <IconTile name="team" />
                  <View style={styles.text}>
                    <Text variant="label">{s.team.name}</Text>
                  </View>
                </View>
                <NextRow childId={child.id} item={s} go={go} />
              </View>
            ))
          : null}
        {items.map((i) => {
          const scheduled = schedules.data?.items.find((x) => x.registrationId === i.id);
          const payRef = refIn(payButtons, i.id);
          const feeRef = refIn(feeLines, i.id);
          return (
            <View key={i.id} testID="child-season-row" style={card.card}>
              <View style={styles.row}>
                <IconTile name="team" />
                <View style={styles.text}>
                  <Text variant="label" testID="child-season-team">
                    {i.team ? i.team.name : SEASONS.noTeam}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {SEASONS.seasonLine(i.seasonName, i.orgName)}
                  </Text>
                  {(i.team?.staffGroups ?? [])
                    .filter((g) => g.people.length > 0)
                    .map((g) => (
                      <Text
                        key={g.label}
                        variant="caption"
                        tone="muted"
                        testID="child-season-staff"
                      >
                        {SEASONS.staff(g)}
                      </Text>
                    ))}
                  <Text variant="caption" tone="muted" testID="child-season-division">
                    {i.division?.name ?? SEASONS.needsDivision}
                  </Text>
                </View>
              </View>
              {i.fee ? (
                <View style={card.divider}>
                  <ChildFeeLine
                    registrationId={i.id}
                    fee={i.fee}
                    orgName={i.orgName}
                    feeRef={feeRef}
                    payRef={payRef}
                    onPay={() =>
                      openPay(
                        {
                          // The Pay button; once it is gone (paid), the fee line takes the focus.
                          get current() {
                            return payRef.current ?? feeRef.current;
                          },
                        },
                        i.id,
                      )
                    }
                  />
                </View>
              ) : null}
              {scheduled ? <NextRow childId={child.id} item={scheduled} go={go} /> : null}
            </View>
          );
        })}
        {items.length > 0 && schedules.isPending && schedules.fetchStatus !== "idle" ? (
          <Placeholder rows={1} />
        ) : null}
        <View style={waiting.length > 0 ? [card.card, styles.padded] : null}>
          <ChildWaitlist
            childId={child.id}
            childName={child.firstName}
            entries={waiting}
            onFinish={signUpPage}
            onGone={() => focusNode(headingRef.current)}
          />
        </View>
        <ChildSignUps items={signUps} childId={child.id} onOpen={signUpPage} />
        {after}
      </View>
    </HomeSection>
  );
}
