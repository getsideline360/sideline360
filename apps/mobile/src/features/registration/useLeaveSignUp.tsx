import { useIsFocused, useRouter } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { useDiscardGuard } from "@/features/common/useDiscardGuard";
import { BACK_ACTIONS, useOriginReturn } from "@/features/notices/useOriginBack";
import { Button, Heading, Sheet, Text } from "@/ui";
import { LEAVE } from "./wording";

/**
 * Everything that leaves the sign-up, in one guard (037 A5): two guards on one page would each answer the same Back. Back on a page
 * behind a row returns to the list; from the list it leaves, as Exit does, first asking "Leave registration?" when there are answers to
 * lose (120a). A page opened from Home's Needs you then returns to Home (016). While something is being sent Back waits for the answer,
 * so the answers can't change under it. `done`: the sign-up's own navigation goes through unheld.
 */
export function useLeaveSignUp({
  code,
  onPage,
  busy,
  dirty,
  done,
  onBackToList,
}: {
  code: string;
  /** A page behind a row is open. */
  onPage: boolean;
  busy: boolean;
  dirty: boolean;
  done: boolean;
  onBackToList: () => void;
}) {
  const router = useRouter();
  const focused = useIsFocused();
  const { to, goBack: returnToOrigin } = useOriginReturn(code);
  const [asking, setAsking] = useState<{ leave: () => void } | null>(null);

  // Answers are guarded even from another tab; the rest only while this page is on top, where a Back can start.
  const held = !done && (dirty || (focused && (onPage || to !== null)));
  const { markSaved } = useDiscardGuard(held, {
    discardOnTabTap: true,
    onLeft: (action) => {
      if (BACK_ACTIONS.has(action)) returnToOrigin();
    },
    intercept: ({ action, repeat }) => {
      const isBack = BACK_ACTIONS.has(action);
      if (isBack && busy) return true;
      if (isBack && onPage) {
        onBackToList();
        return true;
      }
      const leave = () => {
        repeat();
        if (isBack) returnToOrigin();
      };
      if (dirty) setAsking({ leave });
      else leave();
      return true;
    },
  });

  const exit = () => {
    // Only the Back is sent from here. The guard lets it through and then returns to Home: sent together, the switch of tab takes the
    // focus first, the guard lets go, and the page is left behind on the Family tab.
    const leave = () => {
      markSaved();
      router.back();
    };
    if (dirty) setAsking({ leave });
    else leave();
  };

  const dialog = asking ? (
    <LeaveSheet
      onStay={() => setAsking(null)}
      onLeave={() => {
        setAsking(null);
        markSaved();
        asking.leave();
      }}
    />
  ) : null;

  return { dialog, exit, exitTestID: to?.testID ?? "signup-close" };
}

function LeaveSheet({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const headingRef = useRef<ComponentRef<typeof View>>(null);
  useInitialFocus(headingRef);
  return (
    <Sheet testID="discard-dialog" onClose={onStay}>
      <View ref={headingRef} accessible accessibilityRole="header">
        <Heading level="heading">{LEAVE.title}</Heading>
      </View>
      <Text>{LEAVE.message}</Text>
      <Button large label={LEAVE.stay} testID="discard-cancel" onPress={onStay} />
      <Button variant="secondary" label={LEAVE.leave} testID="discard-confirm" onPress={onLeave} />
    </Sheet>
  );
}
