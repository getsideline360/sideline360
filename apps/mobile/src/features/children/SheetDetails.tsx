import type { ChildDetail } from "@sm/contracts";
import { formatDate, listAnd } from "@sm/domain";
import { useQuery } from "@tanstack/react-query";
import { type ComponentRef, createRef, type RefObject, useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { queryKeys } from "@/api/keys";
import { isNotFound, retryTransient } from "@/features/common/errors";
import { HomeSection, useHomeCardStyles } from "@/features/home/HomeSection";
import { SIZE_LABELS } from "@/features/registration/detailsWording";
import { registrationApi } from "@/features/registration/registrationApi";
import type { useChildRegistrations } from "@/features/registration/useRegistrationQueries";
import { SEASONS } from "@/features/registration/wording";
import { SIGNED } from "@/features/waivers/wording";
import { Button, Icon, type IconName, makeStyles, Tappable, Text } from "@/ui";
import { type Go, IconTile, useRowStyles } from "./SheetTeam";
import { CHILD_PAGE } from "./wording";

/** Two facts side by side need this much width at normal text size; below it each takes a line. */
const TWO_COLUMNS_FROM_WIDTH = 320;

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: t.space.sm },
  fact: { flexGrow: 1, paddingHorizontal: t.space.md, paddingVertical: t.space.sm },
  half: { flexBasis: "45%" as const },
  whole: { flexBasis: "100%" as const },
}));

/** The sheet's read shares the API's per-adult details limit with saving, so it is read rarely. */
const DETAILS_FRESH_MS = 10 * 60 * 1000;

/**
 * The child's details for the two facts the sheet shows. A 404 here only leaves those facts out: losing the child is said by the
 * child and sign-up reads, so this one must not send anyone to Family. Kept under the details key, so it is dropped and invalidated
 * with it; a save writes it too, so opening, switching and returning read nothing while it is fresh.
 */
function useSheetDetails(childId: string) {
  return useQuery({
    queryKey: queryKeys.childDetailsSheet(childId),
    queryFn: () =>
      registrationApi.childDetails(childId).catch((error: unknown) => {
        if (isNotFound(error)) return null;
        throw error;
      }),
    retry: retryTransient,
    staleTime: DETAILS_FRESH_MS,
    gcTime: DETAILS_FRESH_MS,
  });
}

/** One fact about the child, heard with its name in one piece. */
function Fact({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const { fontScale, width } = useWindowDimensions();
  const cell = width / fontScale >= TWO_COLUMNS_FROM_WIDTH ? styles.half : styles.whole;
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${value}`}
      style={[card.card, styles.fact, cell]}
    >
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="label" testID={testID}>
        {value}
      </Text>
    </View>
  );
}

/** A row of a card that opens a page; Back returns focus to it. */
function LinkRow({
  icon,
  title,
  subtitle,
  testID,
  divided = false,
  onPress,
}: {
  icon?: IconName;
  title: string;
  subtitle: string;
  testID: string;
  divided?: boolean;
  onPress: (opener: RefObject<unknown>) => void;
}) {
  const styles = useRowStyles();
  const card = useHomeCardStyles();
  const ref = useRef<ComponentRef<typeof Tappable>>(null);
  return (
    <View style={divided ? card.divider : null}>
      <Tappable
        ref={ref}
        label={`${title}, ${subtitle}`}
        onPress={() => onPress(ref)}
        testID={testID}
      >
        <View style={styles.row}>
          {icon ? <IconTile name={icon} /> : null}
          <View style={styles.text}>
            <Text variant="label">{title}</Text>
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          </View>
          <Icon name="chevron" tone="muted" />
        </View>
      </Tappable>
    </View>
  );
}

/**
 * The rest of the child sheet (119b A6): Player details (Edit; date of birth, "Goes by", jersey size when known, whether a health
 * note is stored, never its text; All details), Documents (what was signed, per sign-up, ended ones too) and More (Guardians, More
 * options). If the details read fails, the jersey and health facts are left out and the rest works.
 */
export function SheetDetails({
  child,
  registrations,
  go,
}: {
  child: ChildDetail;
  registrations: ReturnType<typeof useChildRegistrations>;
  go: Go;
}) {
  const styles = useStyles();
  const rows = useRowStyles();
  const card = useHomeCardStyles();
  const editRef = useRef<ComponentRef<typeof Button>>(null);
  const viewButtons = useRef(new Map<string, RefObject<ComponentRef<typeof Button> | null>>());
  const details = useSheetDetails(child.id);
  const health = details.data?.items.health?.value;
  const jersey = details.data?.last?.answers?.jersey;
  const childId = child.id;

  const signed = [
    ...(registrations.data?.items ?? []).map((i) => ({
      id: i.id,
      season: i.seasonName,
      org: i.orgName,
      testID: "child-season-waivers",
    })),
    // 049: the sign-up is over; what was signed stays with the family.
    ...(registrations.data?.endedSigned ?? []).map((e) => ({
      id: e.registrationId,
      season: e.seasonName,
      org: e.orgName,
      testID: "child-ended-waivers",
    })),
  ];

  const canWithdraw = (registrations.data?.items ?? []).some((i) => i.can.withdraw);
  const moreSubtitle = [
    CHILD_PAGE.activity,
    canWithdraw ? SEASONS.withdraw.toLowerCase() : null,
    child.can.leave || child.can.handOff ? CHILD_PAGE.leave : null,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");

  return (
    <>
      <HomeSection
        title={CHILD_PAGE.details}
        testID="child-player-details"
        link={
          <Button
            ref={editRef}
            variant="secondary"
            label={CHILD_PAGE.edit}
            accessibilityLabel={CHILD_PAGE.editSpoken}
            testID="child-edit"
            onPress={() =>
              go(editRef, { pathname: "/(tabs)/kids/[childId]/edit", params: { childId } })
            }
          />
        }
      >
        <View style={rows.sections}>
          <View style={styles.grid}>
            <Fact
              label={CHILD_PAGE.born}
              value={formatDate(child.dateOfBirth)}
              testID="child-born"
            />
            {child.preferredName ? (
              <Fact label={CHILD_PAGE.goesBy} value={child.preferredName} testID="child-goes-by" />
            ) : null}
            {jersey ? (
              <Fact label={CHILD_PAGE.jersey} value={SIZE_LABELS[jersey]} testID="child-jersey" />
            ) : null}
            {details.data ? (
              <Fact
                label={CHILD_PAGE.health}
                value={
                  health && !health.nothing && health.note
                    ? CHILD_PAGE.onFile
                    : CHILD_PAGE.noneGiven
                }
                testID="child-health"
              />
            ) : null}
          </View>
          <View style={card.card}>
            <LinkRow
              title={CHILD_PAGE.allDetails}
              subtitle={CHILD_PAGE.allDetailsAbout}
              testID="child-details"
              onPress={(opener) =>
                go(opener, { pathname: "/(tabs)/kids/[childId]/details", params: { childId } })
              }
            />
          </View>
        </View>
      </HomeSection>

      {signed.length > 0 ? (
        <HomeSection title={CHILD_PAGE.documents} testID="child-documents">
          <View style={card.card}>
            {signed.map((s, index) => {
              let ref = viewButtons.current.get(s.id);
              if (!ref) {
                ref = createRef();
                viewButtons.current.set(s.id, ref);
              }
              const opener = ref;
              return (
                <View
                  key={s.id}
                  testID={s.testID === "child-ended-waivers" ? "child-ended-signed" : undefined}
                  style={[rows.row, index > 0 && card.divider]}
                >
                  <View style={rows.text}>
                    <Text variant="label">{SIGNED.row}</Text>
                    <Text variant="caption" tone="muted">
                      {SEASONS.seasonLine(s.season, s.org)}
                    </Text>
                  </View>
                  <Button
                    ref={opener}
                    variant="secondary"
                    label={CHILD_PAGE.view}
                    accessibilityLabel={`${SIGNED.row}, ${s.season}`}
                    testID={s.testID}
                    onPress={() =>
                      go(opener, {
                        pathname: "/(tabs)/kids/[childId]/waivers",
                        params: { childId, registrationId: s.id },
                      })
                    }
                  />
                </View>
              );
            })}
          </View>
        </HomeSection>
      ) : null}

      <HomeSection title={CHILD_PAGE.moreSection} testID="child-more-section">
        <View style={card.card}>
          <LinkRow
            icon="family"
            title={CHILD_PAGE.guardians}
            subtitle={listAnd(child.guardians.map((g) => `${g.firstName} ${g.lastName}`))}
            testID="child-guardians"
            onPress={(opener) =>
              go(opener, { pathname: "/(tabs)/kids/[childId]/guardians", params: { childId } })
            }
          />
          <LinkRow
            icon="more"
            title={CHILD_PAGE.more}
            subtitle={moreSubtitle}
            testID="child-more"
            divided
            onPress={(opener) =>
              go(opener, { pathname: "/(tabs)/kids/[childId]/more", params: { childId } })
            }
          />
        </View>
      </HomeSection>
    </>
  );
}
