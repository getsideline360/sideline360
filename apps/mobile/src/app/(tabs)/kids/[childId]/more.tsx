import { Stack, useRouter } from "expo-router";
import { type ComponentRef, type RefObject, useRef } from "react";
import { View } from "react-native";
import { useInitialFocus, useReturnFocus } from "@/a11y/focus";
import { useBackFromChildSheet } from "@/features/children/useBackFromChildSheet";
import { useChild } from "@/features/children/useChild";
import { CHILD_PAGE } from "@/features/children/wording";
import { LoadError } from "@/features/common/errors";
import { useStringParam } from "@/features/common/params";
import { FamilyRow, IconTile } from "@/features/family/FamilyRow";
import { LeaveAction } from "@/features/guardians/LeaveAction";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { WithdrawRows } from "@/features/registration/WithdrawRows";
import {
  Heading,
  HomeThemeProvider,
  makeStyles,
  navyHeaderOptions,
  Placeholder,
  Screen,
  Text,
} from "@/ui";

const useStyles = makeStyles((t) => ({ part: { padding: t.space.md } }));

/**
 * More options (018 FR-009, 119b): what the child sheet keeps one tap further, Activity (today's full Activity page), Withdraw from a
 * season and Leave as guardian (today's rules), as the rows of one white card (119c). Focus: the heading when opened; the Activity row when returned to from Activity.
 */
export default function ChildMoreOptions() {
  return (
    <HomeThemeProvider>
      <Page />
    </HomeThemeProvider>
  );
}

function Page() {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const childId = useStringParam("childId");
  const back = useBackFromChildSheet();
  const child = useChild(childId);
  const router = useRouter();
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  const activityRef = useRef<unknown>(null);
  const noFallback = useRef<unknown>(null);
  const remember = useReturnFocus(noFallback as RefObject<unknown>);
  useInitialFocus(headingRef);
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: CHILD_PAGE.more, ...navyHeaderOptions, ...back }} />
      <Heading ref={headingRef} testID="child-more-heading" caps>
        {CHILD_PAGE.more}
      </Heading>
      <View style={card.card}>
        <FamilyRow
          lead={<IconTile name="clock" />}
          label={CHILD_PAGE.activity}
          testID="child-more-activity"
          rowRef={(node) => {
            activityRef.current = node;
          }}
          onPress={() => {
            remember(activityRef);
            router.push({ pathname: "/(tabs)/kids/[childId]/activity", params: { childId } });
          }}
        >
          <Text variant="label">{CHILD_PAGE.activity}</Text>
        </FamilyRow>
        {child.isPending && child.fetchStatus !== "idle" ? (
          <View style={[styles.part, card.divider]}>
            <Placeholder rows={1} />
          </View>
        ) : null}
        {child.data ? (
          <WithdrawRows
            childId={childId}
            childName={child.data.firstName}
            headingRef={headingRef}
          />
        ) : null}
        {child.data ? <LeaveAction child={child.data} /> : null}
      </View>
      {child.isError ? (
        <LoadError error={child.error} onRetry={() => void child.refetch()} />
      ) : null}
    </Screen>
  );
}
