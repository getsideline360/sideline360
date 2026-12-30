import type { ChildDetail, ChildSummary } from "@sm/contracts";
import { useQuery } from "@tanstack/react-query";
import { Stack, useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import {
  type ComponentRef,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type ScrollView, View } from "react-native";
import { useFocusWhenReady, useReturnFocus } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { useSession } from "@/auth/session";
import { LoadError } from "@/features/common/errors";
import { useStringParam } from "@/features/common/params";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { useOriginBack } from "@/features/notices/useOriginBack";
import { takePayAfterRegister } from "@/features/registration/payAfterRegister";
import { useChildRegistrations } from "@/features/registration/useRegistrationQueries";
import { SEASONS } from "@/features/registration/wording";
import { Button, Heading, HomeThemeProvider, Placeholder, RouteSheet, Text } from "@/ui";
import { ChildSwitcher } from "./ChildSwitcher";
import { SheetDetails } from "./SheetDetails";
import { type Go, SheetTeam, useRowStyles } from "./SheetTeam";
import { useChild } from "./useChild";
import { CHILD_PAGE } from "./wording";

type Registrations = ReturnType<typeof useChildRegistrations>;

/** The sheet's name line and the switcher under it: there at once, before the child has loaded. */
function Head({
  name,
  headingRef,
  testID,
  kids,
  current,
}: {
  name: string;
  headingRef?: Ref<ComponentRef<typeof Text>>;
  testID?: string | undefined;
  kids: readonly ChildSummary[];
  current: string;
}) {
  const router = useRouter();
  return (
    <>
      {name ? (
        <Heading {...(headingRef ? { ref: headingRef } : null)} testID={testID} caps>
          {name}
        </Heading>
      ) : null}
      <ChildSwitcher
        kids={kids}
        current={current}
        onSwitch={(next) => router.setParams({ childId: next, registered: "" })}
      />
    </>
  );
}

/**
 * The sheet's parts for a loaded child, in order (119b A6): the after-Register line (when due), the name and switcher, Team, Player
 * details, Documents, More. Remounted per child (the switcher swaps the child in place).
 */
function Profile({
  child,
  kids,
  registrations,
}: {
  child: ChildDetail;
  kids: readonly ChildSummary[];
  registrations: Registrations;
}) {
  const card = useHomeCardStyles();
  const rows = useRowStyles();
  const router = useRouter();
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  const bannerRef = useRef<ComponentRef<typeof Text>>(null);
  // Back from a page opened here focuses the control that opened it; pages that don't remember one leave focus alone (001 FR-031).
  const noFallback = useRef<unknown>(null);
  // 013: back from the pay step opened by Register (no opener to remember) focuses the after-Register card.
  const returnTarget = useMemo(
    () => ({
      get current() {
        return bannerRef.current ?? noFallback.current;
      },
    }),
    [],
  );
  const remember = useReturnFocus(returnTarget as RefObject<unknown>);
  const go: Go = (opener, href) => {
    remember(opener);
    router.push(href as never);
  };
  /** 013: the row's Pay opens the pay step (the blur ends the confirmation line, as for any page opened from here). */
  const openPay = (opener: RefObject<unknown>, registrationId: string) => {
    remember(opener);
    router.push({
      pathname: "/(tabs)/kids/[childId]/pay",
      params: { childId: child.id, registrationId, from: "child" },
    });
  };
  // 009: right after Register the sheet opens with `registered=<id>`: the confirmation line (from the child's registrations, matched by
  // id) is shown and takes focus when it arrives. It is shown for this visit only: leaving drops it.
  // Blur ends it (009), except the blur by the pay step Register pushes (013: Pay later returns to it, focused; `payAfterRegister`).
  const registeredParam = useStringParam("registered");
  const [bannerFor, setBannerFor] = useState(registeredParam);
  const shownFor = useRef(bannerFor);
  shownFor.current = bannerFor;
  useFocusEffect(
    useCallback(
      () => () => {
        if (!takePayAfterRegister(shownFor.current)) setBannerFor("");
      },
      [],
    ),
  );
  const confirmed =
    bannerFor === "" ? undefined : registrations.data?.items.find((i) => i.id === bannerFor);
  useFocusWhenReady(headingRef, true);
  useFocusWhenReady(bannerRef, confirmed !== undefined);

  return (
    <>
      {confirmed ? (
        <View testID="child-registered-card" style={[card.card, rows.padded]}>
          <Text
            ref={bannerRef}
            accessibilityRole="alert"
            testID="child-registered-banner"
            variant="label"
          >
            {SEASONS.banner(child.firstName, confirmed.seasonName, confirmed.orgName)}
          </Text>
        </View>
      ) : null}
      <Head
        name={`${child.firstName} ${child.lastName}`}
        headingRef={headingRef}
        testID="child-heading"
        kids={kids}
        current={child.id}
      />
      <SheetTeam child={child} registrations={registrations} go={go} openPay={openPay} />
      <SheetDetails child={child} registrations={registrations} go={go} />
    </>
  );
}

function ChildSheetContent() {
  const childId = useStringParam("childId");
  const originBack = useOriginBack(childId);
  const session = useSession();
  const child = useChild(childId);
  const registrations = useChildRegistrations(childId);
  const kids = useQuery({
    queryKey: queryKeys.children,
    queryFn: api.listChildren,
    enabled: session.status === "signedIn",
  });
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  useRefreshOnFocus(child.refetch);
  // 050: an offer arrives while the sheet is out of sight.
  useRefreshOnFocus(registrations.refetch);
  // The switcher swaps the child in place (018 D3): the new child's sheet starts at the top.
  const shown = useRef(childId);
  useEffect(() => {
    if (shown.current === childId) return;
    shown.current = childId;
    scrollRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [childId]);

  const list = kids.data?.children ?? [];
  const summary = list.find((k) => k.id === childId);
  // One main action at a time: Done is blue only when no Pay button shows.
  const owes = (registrations.data?.items ?? []).some(
    (i) => i.fee?.can.pay === true && i.fee.amountCents !== null,
  );

  return (
    <RouteSheet
      testID="child-sheet"
      tone="page"
      scrollRef={scrollRef}
      footer={(close) => (
        <Button
          variant={owes ? "secondary" : "primary"}
          label={CHILD_PAGE.done}
          testID="child-done"
          onPress={close}
        />
      )}
    >
      <Stack.Screen options={{ title: CHILD_PAGE.title, ...originBack }} />
      {child.data ? (
        <Profile key={child.data.id} child={child.data} kids={list} registrations={registrations} />
      ) : (
        <>
          <Head
            name={summary ? `${summary.firstName} ${summary.lastName}` : ""}
            kids={list}
            current={childId}
          />
          {child.isPending ? <Placeholder /> : null}
        </>
      )}
      {child.isError ? (
        <LoadError error={child.error} onRetry={() => void child.refetch()} />
      ) : null}
    </RouteSheet>
  );
}

export function ChildSheet() {
  // Outside the sheet's frame, so the frame is drawn in this look too.
  return (
    <HomeThemeProvider>
      <ChildSheetContent />
    </HomeThemeProvider>
  );
}
