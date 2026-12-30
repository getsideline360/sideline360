import type { ApiErrorCode, ChildDetail, GuardianView } from "@sm/contracts";
import { Stack, useRouter } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { View } from "react-native";
import { useFocusWhenReady } from "@/a11y/focus";
import { useChild } from "@/features/children/useChild";
import { ActionError, LoadError } from "@/features/common/errors";
import { useStringParam } from "@/features/common/params";
import {
  Button,
  type ButtonVariant,
  Heading,
  HomeThemeProvider,
  makeStyles,
  RouteSheet,
  Text,
} from "@/ui";

const useStyles = makeStyles((t) => ({ actions: { gap: t.space.sm } }));

export type GuardianConfirm = {
  /** The route's name, as before (no bar shows it: the sheet's heading says where you are). */
  title: string;
  /** Prefix of the test ids: `<ids>-heading`, `-sentence`, `-confirm`, `-cancel`, `-error`. */
  ids: string;
  heading: (name: string) => string;
  sentence: (name: string, child: ChildDetail) => string;
  confirmLabel: string;
  confirmVariant: ButtonVariant;
  byCode: Partial<Record<ApiErrorCode, string>>;
  pending: boolean;
  error: unknown;
  onConfirm: () => void;
};

function Content({ title, ids, ...ask }: GuardianConfirm) {
  const styles = useStyles();
  const router = useRouter();
  const childId = useStringParam("childId");
  const guardianshipId = useStringParam("guardianshipId");
  const child = useChild(childId);
  const headingRef = useRef<ComponentRef<typeof Heading>>(null);
  const guardian: GuardianView | undefined = child.data?.guardians.find(
    (g) => g.guardianshipId === guardianshipId,
  );
  useFocusWhenReady(headingRef, child.isSuccess);
  // Once the sheet is leaving by its own controls nothing can be confirmed; while a request is on its way it stays open,
  // so the answer is never a surprise and the route is popped once.
  const [leaving, setLeaving] = useState(false);

  const name = guardian ? `${guardian.firstName} ${guardian.lastName}` : "";
  return (
    <RouteSheet
      testID={`${ids}-sheet`}
      tone="page"
      canClose={!ask.pending}
      onClosing={() => setLeaving(true)}
    >
      <Stack.Screen options={{ title }} />
      {child.isError ? (
        <LoadError error={child.error} onRetry={() => void child.refetch()} />
      ) : null}
      {child.isSuccess && !guardian ? (
        <>
          <Heading ref={headingRef} level="heading" caps testID={`${ids}-heading`}>
            This guardian is no longer on the list
          </Heading>
          <Button label="Back" onPress={() => router.back()} />
        </>
      ) : null}
      {child.data && guardian ? (
        <>
          <Heading ref={headingRef} level="heading" caps testID={`${ids}-heading`}>
            {ask.heading(name)}
          </Heading>
          <Text testID={`${ids}-sentence`}>{ask.sentence(name, child.data)}</Text>
          <View style={styles.actions}>
            <Button
              variant={ask.confirmVariant}
              label={ask.confirmLabel}
              testID={`${ids}-confirm`}
              loading={ask.pending}
              disabled={leaving}
              onPress={ask.onConfirm}
            />
            <Button
              variant="secondary"
              label="Cancel"
              testID={`${ids}-cancel`}
              disabled={ask.pending}
              onPress={() => router.back()}
            />
          </View>
          <ActionError
            error={ask.error}
            testID={`${ids}-error`}
            byCode={ask.byCode}
            onRetry={ask.onConfirm}
          />
        </>
      ) : null}
    </RouteSheet>
  );
}

/**
 * The short sheet that asks before a guardian is removed or made managing (119c; docs/design.md "Confirms"): over the page it was
 * opened from, in the new look. Close, the dimmed area and a drag down leave as Cancel does, writing nothing. Focus: the heading.
 */
export function GuardianConfirmSheet(props: GuardianConfirm) {
  // Outside the sheet's frame, so the frame is drawn in this look too.
  return (
    <HomeThemeProvider>
      <Content {...props} />
    </HomeThemeProvider>
  );
}
