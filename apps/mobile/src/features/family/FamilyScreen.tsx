import type { ChildDetail, ChildSummary } from "@sm/contracts";
import { listAnd } from "@sm/domain";
import { home } from "@sm/theme";
import { useQuery } from "@tanstack/react-query";
import { Redirect, Stack, useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { type ComponentRef, useCallback, useRef } from "react";
import type { ScrollView } from "react-native";
import { View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { useSession } from "@/auth/session";
import { setGoneNotice, useGoneNotice } from "@/features/admin/goneNotice";
import { useIsAdmin } from "@/features/chat/ChatClubHeader";
import { FIND } from "@/features/clubs/wording";
import { LoadError } from "@/features/common/errors";
import { HomeHeader } from "@/features/home/HomeHeader";
import { HomeSection, useHomeCardStyles } from "@/features/home/HomeSection";
import { openInHome } from "@/features/home/openInHome";
import { useNeedsYou } from "@/features/home/useNeedsYou";
import { useOpeners } from "@/features/home/useOpeners";
import { HEADER_TITLE } from "@/features/home/wording";
import { usePhoneNotifications } from "@/push/usePhoneNotifications";
import {
  Banner,
  Button,
  ChildMark,
  EmptyState,
  Heading,
  HomeThemeProvider,
  Icon,
  makeStyles,
  Placeholder,
  Screen,
  Tappable,
  Text,
} from "@/ui";
import { FamilyPayments } from "./FamilyPayments";
import { FamilyRow, IconTile } from "./FamilyRow";
import { useChildReads, useRegistrationReads } from "./useFamilyReads";
import { FAMILY } from "./wording";

const useStyles = makeStyles((t) => ({
  part: { gap: t.space.sm },
  link: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.xs,
  },
}));

/** "Sarah and Mike Carter", or each full name when the last names differ. */
function guardianNames(children: readonly ChildDetail[]): string {
  const adults = new Map(children.flatMap((c) => c.guardians).map((g) => [g.adultId, g]));
  const all = [...adults.values()];
  const last = all[0]?.lastName;
  return all.length > 1 && all.every((g) => g.lastName === last)
    ? `${listAnd(all.map((g) => g.firstName))} ${last}`
    : listAnd(all.map((g) => `${g.firstName} ${g.lastName}`));
}

/**
 * Family, the tab's first screen (119b A1–A3): the club header, the children, their registrations and payments, then
 * guardians and account. Each child's reads fail on their own, and a failed part never hides the rest. Focus: the
 * screen title; Back returns it to what opened the page. Re-pressing the tab scrolls to the top.
 */
export function FamilyScreen() {
  return (
    <HomeThemeProvider>
      <Family />
    </HomeThemeProvider>
  );
}

function Family() {
  const router = useRouter();
  const session = useSession();
  const styles = useStyles();
  const card = useHomeCardStyles();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(titleRef);
  const { refFor, opened } = useOpeners(titleRef);

  const kids = useQuery({
    queryKey: queryKeys.children,
    queryFn: api.listChildren,
    enabled: session.status === "signedIn",
  });
  useRefreshOnFocus(kids.refetch);
  const children = kids.data?.children ?? [];
  const ids = children.map((c) => c.id);
  const details = useChildReads(ids);
  const registrations = useRegistrationReads(ids);
  const needs = useNeedsYou();
  const { isAdmin, initials } = useIsAdmin();
  const push = usePhoneNotifications();
  useRefreshOnFocus(push.reload);
  const goneNotice = useGoneNotice();
  // The "no longer an admin" message stays until this tab loses focus.
  useFocusEffect(useCallback(() => () => setGoneNotice(null), []));

  // A 401 that a refresh did not fix has already signed this phone out (api client): back to sign-in.
  if (session.status === "signedOut") return <Redirect href="/(auth)/sign-in" />;

  const open = (id: string, go: () => void) => {
    opened(id);
    go();
  };
  const addChild = () => open("kids-add", () => router.push("/(tabs)/kids/add"));

  const childRow = (child: ChildSummary, i: number) => {
    const name = `${child.firstName} ${child.lastName}`;
    const items = registrations[i]?.data?.items ?? [];
    const team =
      items.find((r) => r.team)?.team?.name ?? items.find((r) => r.division)?.division?.name;
    const id = `kid-row-${child.id}`;
    return (
      <View key={child.id} style={i > 0 && card.divider}>
        <FamilyRow
          testID={id}
          rowRef={refFor(id)}
          label={team ? `${name}, ${team}` : name}
          lead={
            <ChildMark
              name={child.firstName}
              colorSlot={child.colorSlot}
              size={home.size.dateTile}
              shaped
              grows
            />
          }
          onPress={() =>
            open(id, () =>
              router.push({ pathname: "/(tabs)/kids/[childId]", params: { childId: child.id } }),
            )
          }
        >
          <Text variant="label">{name}</Text>
          {team ? (
            <Text variant="caption" tone="muted">
              {team}
            </Text>
          ) : null}
        </FamilyRow>
      </View>
    );
  };

  // Names only when every child's read answered: half a list would read as the whole family.
  const everyChild = details.flatMap((d) => (d.data && !d.isError ? [d.data] : []));
  const names = everyChild.length === children.length ? guardianNames(everyChild) : "";
  const failedDetails = details.filter((d) => d.isError);

  const accountRow = (
    id: string,
    icon: "family" | "bell" | "manage",
    title: string,
    caption: string,
    go: () => void,
    first = false,
  ) => (
    <View style={!first && card.divider}>
      <FamilyRow
        testID={id}
        rowRef={refFor(id)}
        label={caption ? `${title}, ${caption}` : title}
        lead={<IconTile name={icon} />}
        onPress={() => open(id, go)}
      >
        <Text variant="label">{title}</Text>
        {caption ? (
          <Text variant="caption" tone="muted">
            {caption}
          </Text>
        ) : null}
      </FamilyRow>
    </View>
  );

  const account = (
    <HomeSection testID="family-account" title={FAMILY.account}>
      <View style={styles.part}>
        {failedDetails[0] ? (
          <LoadError
            error={failedDetails[0].error}
            onRetry={() => {
              for (const read of failedDetails) void read.refetch();
            }}
          />
        ) : null}
        <View style={card.card}>
          {children.length > 0
            ? accountRow(
                "family-guardians",
                "family",
                FAMILY.guardians,
                names,
                () => {
                  const only = children.length === 1 ? children[0] : undefined;
                  if (only)
                    router.push({
                      pathname: "/(tabs)/kids/[childId]/guardians",
                      params: { childId: only.id },
                    });
                  else router.push("/(tabs)/kids/guardians");
                },
                true,
              )
            : null}
          {accountRow(
            "family-notifications",
            "bell",
            FAMILY.notifications,
            push.on === undefined ? "" : push.on ? FAMILY.notificationsOn : FAMILY.notificationsOff,
            () => openInHome(router, "/(tabs)/home/account", "family"),
            children.length === 0,
          )}
          {accountRow("family-profile", "manage", FAMILY.profile, FAMILY.profileHint, () =>
            openInHome(router, "/(tabs)/home/account/edit", "family"),
          )}
        </View>
      </View>
    </HomeSection>
  );

  return (
    <Screen
      scroll
      scrollRef={scrollRef}
      headerless
      // The same navy as the header bar under it.
      topColor={home.color.navy}
      header={
        <HomeHeader
          title={HEADER_TITLE}
          idPrefix="family"
          titleId="family-header-title"
          initials={initials}
          avatarRef={refFor("family-avatar")}
          bellRef={refFor("family-bell")}
          adminRef={refFor("family-admin")}
          onAdmin={
            isAdmin
              ? () =>
                  open("family-admin", () => {
                    // Switch tabs, then pop that stack: admin mode always opens on Season.
                    router.navigate("/(tabs)/admin");
                    router.dismissAll();
                  })
              : undefined
          }
          onAccount={() =>
            open("family-avatar", () => openInHome(router, "/(tabs)/home/account", "family"))
          }
          onActivity={() =>
            open("family-bell", () => openInHome(router, "/(tabs)/home/activity", "family"))
          }
        />
      }
    >
      {/* The clock reads light over the navy header. */}
      <Stack.Screen options={{ statusBarStyle: "light" }} />
      <Heading ref={titleRef} testID="kids-title" level="title" caps>
        {FAMILY.title}
      </Heading>
      {goneNotice ? <Banner kind="info" message={goneNotice} /> : null}
      {kids.isError ? <LoadError error={kids.error} onRetry={() => void kids.refetch()} /> : null}
      {kids.isSuccess && children.length === 0 ? (
        <View style={styles.part}>
          <EmptyState testID="kids-empty" title={FAMILY.noChildren} body={FAMILY.noChildrenBody} />
          <Button
            ref={refFor("kids-add")}
            label={FAMILY.addChild}
            onPress={addChild}
            testID="kids-add"
          />
          <Button
            ref={refFor("kids-find")}
            label={FIND.title}
            variant="secondary"
            onPress={() => open("kids-find", () => router.push("/(tabs)/kids/find"))}
            testID="kids-find"
          />
        </View>
      ) : null}
      {kids.isPending || children.length > 0 ? (
        <>
          <HomeSection
            testID="family-children"
            title={FAMILY.children}
            link={
              <Tappable
                ref={refFor("kids-add")}
                label={FAMILY.addChild}
                onPress={addChild}
                testID="kids-add"
              >
                <View style={styles.link}>
                  <Icon name="add" color="onStatusInfo" small />
                  <Text variant="label" color="onStatusInfo" importantForAccessibility="no">
                    {FAMILY.addChild}
                  </Text>
                </View>
              </Tappable>
            }
          >
            {kids.isPending ? (
              <Placeholder rows={2} />
            ) : (
              <View style={card.card}>{children.map(childRow)}</View>
            )}
          </HomeSection>
          {/* One "Loading" for the screen while the children are on their way. */}
          {kids.isPending ? null : (
            <FamilyPayments
              kids={children}
              reads={registrations}
              needs={needs}
              refFor={refFor}
              opened={opened}
            />
          )}
        </>
      ) : null}
      {account}
    </Screen>
  );
}
