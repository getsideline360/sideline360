import { useIsFocused, usePreventRemove, useRouter } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BACK_ACTIONS, useOriginReturn } from "@/features/notices/useOriginBack";
import { IconButton } from "@/ui";

/**
 * Header options for the first page of a stack nested in Home's (Account, Activity). The nested stack has no page under it, so the
 * native header shows no Back; this one pops the parent stack to Home ("Back", as everywhere; flows tap that label). Android's
 * hardware back needs nothing: with one page in the nested stack it bubbles up and pops Home's stack too.
 *
 * 234: called from the nested stack's layout with its origin key. When the stack was opened from Family or Chat (`openInHome`),
 * every Back that removes it (header button, iOS swipe, Android back, Save on Edit my profile) then switches to that tab, as
 * `useOriginBack` does for a notice. The guard is on the nested stack's own route in Home's stack, so a form's discard guard inside
 * it answers first. Only an unbroken visit returns there: once the stack has lost focus (a tab tap took the user elsewhere), Back is
 * the plain Back to Home again, since that tab may have moved on, or gone, in the meantime.
 */
export function useBackToHome(originKey = ""): { headerLeft: () => ReactNode } {
  const router = useRouter();
  const { to, goBack } = useOriginReturn(originKey);
  const focused = useIsFocused();
  const wasFocused = useRef(false);
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (focused) wasFocused.current = true;
    else if (wasFocused.current) setLeft(true);
  }, [focused]);
  usePreventRemove(to !== null && focused && !left, ({ data, repeat }) => {
    repeat();
    if (BACK_ACTIONS.has(data.action.type)) goBack();
  });
  return {
    headerLeft: () => (
      // White: these pages have the navy bar (124a).
      <IconButton
        icon="back"
        label="Back"
        tone="onAccent"
        testID="back-to-home"
        onPress={() => router.back()}
      />
    ),
  };
}
