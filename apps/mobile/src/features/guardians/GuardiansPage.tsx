import { possessive } from "@sm/domain";
import { Stack, useRouter } from "expo-router";
import { type ComponentRef, useRef } from "react";
import { useFocusWhenReady } from "@/a11y/focus";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { useBackFromChildSheet } from "@/features/children/useBackFromChildSheet";
import { useChild } from "@/features/children/useChild";
import { LoadError } from "@/features/common/errors";
import { useStringParam } from "@/features/common/params";
import {
  Button,
  Heading,
  HomeThemeProvider,
  navyHeaderOptions,
  Placeholder,
  Screen,
  Text,
} from "@/ui";
import { GuardianList } from "./GuardianList";

const TITLE = "Guardians";

/**
 * "<child>'s guardians" (119b A5): the guardians and waiting invites, then "Invite a guardian". Who sees which control is what the
 * service says (`can.*`), as on the child page before.
 */
function Page() {
  const childId = useStringParam("childId");
  const child = useChild(childId);
  const back = useBackFromChildSheet();
  const router = useRouter();
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  useRefreshOnFocus(child.refetch);
  useFocusWhenReady(headingRef, child.data !== undefined);

  const data = child.data;
  const title = data ? `${possessive(data.firstName)} guardians` : TITLE;
  const atLimit = data ? data.myRole === "managing" && !data.can.invite : false;
  const open = (
    pathname: "/(tabs)/kids/[childId]/remove" | "/(tabs)/kids/[childId]/hand-off",
    guardianshipId: string,
  ) => router.push({ pathname, params: { childId, guardianshipId } });

  return (
    <Screen scroll>
      <Stack.Screen options={{ title, ...navyHeaderOptions, ...back }} />
      <Heading ref={headingRef} testID="guardians-heading" caps>
        {title}
      </Heading>
      {child.isError ? (
        <LoadError error={child.error} onRetry={() => void child.refetch()} />
      ) : null}
      {child.isPending ? <Placeholder /> : null}
      {data ? (
        <>
          <GuardianList
            child={data}
            go={{
              remove: (g) => open("/(tabs)/kids/[childId]/remove", g.guardianshipId),
              handOff: (g) => open("/(tabs)/kids/[childId]/hand-off", g.guardianshipId),
              openInvite: (invite) =>
                router.push({
                  pathname: "/(tabs)/kids/[childId]/invite",
                  params: { childId, inviteId: invite.inviteId },
                }),
            }}
          />
          {data.can.invite || atLimit ? (
            <Button
              label="Invite a guardian"
              testID="child-invite"
              disabled={atLimit}
              onPress={() =>
                router.push({ pathname: "/(tabs)/kids/[childId]/invite", params: { childId } })
              }
            />
          ) : null}
          {atLimit ? (
            <Text variant="caption" tone="muted" testID="child-invite-limit">
              {`A child can have up to ${data.limits.maxGuardiansAndInvites} guardians and pending invites.`}
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

export function GuardiansPage() {
  return (
    <HomeThemeProvider>
      <Page />
    </HomeThemeProvider>
  );
}
