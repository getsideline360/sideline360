import { useNavigation, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { IconButton } from "@/ui";

/** The child's sheet in the Kids stack (`app/(tabs)/kids/_layout.tsx`). */
const CHILD_SHEET = "[childId]/index";

/** Whether a child's sheet lies under the stack's current page. */
export function isOverChildSheet(
  state: { index?: number; routes: readonly { name?: string }[] } | undefined,
): boolean {
  if (!state) return false;
  const current = state.index ?? state.routes.length - 1;
  return state.routes.slice(0, current).some((r) => r.name === CHILD_SHEET);
}

/**
 * Header options for a page that can be opened from a child's sheet (119d). Over the sheet iOS shows the page as a card whose
 * native header has no Back, so this gives one ("Back", as everywhere; flows tap that label). Otherwise `{}`: the native Back.
 * Spread after `navyHeaderOptions`; `onNavy: false` on a page without the navy bar. The stack is read when the page has opened
 * and each time it comes to the front: on the first render the stack still ends at the sheet, without this page (first
 * simulator run, 2026-12-31: the button never showed).
 */
export function useBackFromChildSheet({ onNavy = true }: { onNavy?: boolean } = {}): {
  headerLeft?: () => ReactNode;
} {
  const router = useRouter();
  const navigation = useNavigation();
  const [overSheet, setOverSheet] = useState(() => isOverChildSheet(navigation.getState()));
  useEffect(() => {
    const read = () => setOverSheet(isOverChildSheet(navigation.getState()));
    read();
    return navigation.addListener("focus", read);
  }, [navigation]);
  if (!overSheet) return {};
  return {
    headerLeft: () => (
      <IconButton
        icon="back"
        label="Back"
        {...(onNavy ? { tone: "onAccent" as const } : null)}
        testID="child-sheet-back"
        onPress={() => router.back()}
      />
    ),
  };
}
