import type { ChildRegistration } from "@sm/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { type ComponentRef, createRef, type RefObject, useRef, useState } from "react";
import { View } from "react-native";
import { focusNode } from "@/a11y/focus";
import { isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { LoadError } from "@/features/common/errors";
import { Button, makeStyles, Placeholder, Text } from "@/ui";
import { useChildRegistrations } from "./useRegistrationQueries";
import { WithdrawDialog } from "./WithdrawDialog";
import { SEASONS } from "./wording";

const useStyles = makeStyles((t) => ({ rows: { gap: t.space.md }, row: { gap: t.space.xs } }));

type ButtonRef = RefObject<ComponentRef<typeof Button> | null>;

/**
 * Withdraw on More options (009 FR-016/017; moved from the child page, 119b): one row per active sign-up, with Withdraw until the
 * season's start date (the API's `can.withdraw`), then "To withdraw, ask <org>.". Withdraw asks first; Cancel returns focus to the
 * button, and a withdrawal refetches and focuses `headingRef`.
 */
export function WithdrawRows({
  childId,
  childName,
  headingRef,
}: {
  childId: string;
  childName: string;
  headingRef: RefObject<ComponentRef<typeof Text> | null>;
}) {
  const styles = useStyles();
  const queryClient = useQueryClient();
  const registrations = useChildRegistrations(childId);
  const buttons = useRef(new Map<string, ButtonRef>()).current;
  const buttonRef = (key: string): ButtonRef => {
    let ref = buttons.get(key);
    if (!ref) {
      ref = createRef();
      buttons.set(key, ref);
    }
    return ref;
  };
  const [asking, setAsking] = useState<ChildRegistration | null>(null);
  // A 404 (no longer my child) is the query client's to handle.
  if (registrations.isError && isApiError(registrations.error, "not_found")) return null;
  return (
    <View style={styles.rows}>
      {registrations.isError ? (
        <LoadError error={registrations.error} onRetry={() => void registrations.refetch()} />
      ) : null}
      {registrations.isPending && registrations.fetchStatus !== "idle" ? (
        <Placeholder rows={1} />
      ) : null}
      {(registrations.data?.items ?? []).map((i) => (
        <View key={i.id} testID="child-withdraw-row" style={styles.row}>
          <Text>{SEASONS.seasonLine(i.seasonName, i.orgName)}</Text>
          {i.can.withdraw ? (
            <Button
              ref={buttonRef(i.id)}
              variant="secondary"
              label={SEASONS.withdraw}
              accessibilityHint={SEASONS.confirm.title(childName, i.seasonName)}
              testID="child-season-withdraw"
              onPress={() => setAsking(i)}
            />
          ) : (
            <Text testID="child-season-ask">{SEASONS.ask(i.orgName)}</Text>
          )}
        </View>
      ))}
      <WithdrawDialog
        childId={childId}
        childName={childName}
        item={asking}
        onCancel={() => {
          const id = asking?.id;
          setAsking(null);
          if (id) focusNode(buttons.get(id)?.current);
        }}
        onDone={async () => {
          setAsking(null);
          await queryClient.invalidateQueries({ queryKey: queryKeys.childRegistrations(childId) });
          await queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(childId) });
          // 018: a season still open for sign-up comes back as a Sign up row.
          await queryClient.invalidateQueries({ queryKey: queryKeys.needsYou });
          focusNode(headingRef.current);
        }}
        onChanged={() =>
          void queryClient.invalidateQueries({ queryKey: queryKeys.childRegistrations(childId) })
        }
      />
    </View>
  );
}
