import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { type ComponentRef, useRef } from "react";
import { useFocusWhenReady } from "@/a11y/focus";
import { queryKeys } from "@/api/keys";
import { useBackFromChildSheet } from "@/features/children/useBackFromChildSheet";
import { LoadError, retryTransient } from "@/features/common/errors";
import { Heading, HomeThemeProvider, navyHeaderOptions, Placeholder, Screen, Text } from "@/ui";
import { SignedPapers } from "./SignedPapers";
import { waiverApi } from "./waiverApi";
import { SIGNED } from "./wording";

/** A family's signed papers of one sign-up (049, A5), in the new look since 119c. A 404 (no longer my child) is the query client's to handle. */
export function FamilyWaiversScreen(props: { childId: string; registrationId: string }) {
  return (
    <HomeThemeProvider>
      <Page {...props} />
    </HomeThemeProvider>
  );
}

function Page({ childId, registrationId }: { childId: string; registrationId: string }) {
  const back = useBackFromChildSheet();
  const query = useQuery({
    queryKey: queryKeys.childWaivers(childId, registrationId),
    queryFn: () => waiverApi.mine(childId, registrationId),
    enabled: childId !== "" && registrationId !== "",
    retry: retryTransient,
  });
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  useFocusWhenReady(headingRef, true);
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: SIGNED.title, ...navyHeaderOptions, ...back }} />
      <Heading ref={headingRef} caps>
        {SIGNED.title}
      </Heading>
      {query.isError && !query.data ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.isPending ? <Placeholder /> : null}
      {query.data?.papers.length === 0 ? <Text testID="signed-none">{SIGNED.none}</Text> : null}
      {query.data ? (
        <SignedPapers
          papers={query.data.papers}
          club={false}
          open={(kind) => waiverApi.openMine(childId, registrationId, kind)}
        />
      ) : null}
    </Screen>
  );
}
