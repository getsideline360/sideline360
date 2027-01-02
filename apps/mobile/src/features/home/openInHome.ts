import type { useRouter } from "expo-router";
import { ACCOUNT_ORIGIN_KEY, ACTIVITY_ORIGIN_KEY, markOpenedFrom } from "@/features/notices/origin";

/**
 * Opens a page of the Home tab on top of Home's root, from another tab (Chat, Family): that stack is popped first, so a second
 * visit never leaves two copies of a page. As the Admin chip: switch tabs, then pop.
 * 234: the tab it was opened from is marked, so Back returns there (`useBackToHome`). Edit my profile opens with no Account page
 * under it: Back and Save go straight back to that tab.
 */
export function openInHome(
  router: ReturnType<typeof useRouter>,
  href: "/(tabs)/home/account" | "/(tabs)/home/account/edit" | "/(tabs)/home/activity",
  from: "family" | "chat",
): void {
  markOpenedFrom(href === "/(tabs)/home/activity" ? ACTIVITY_ORIGIN_KEY : ACCOUNT_ORIGIN_KEY, from);
  router.navigate("/(tabs)/home");
  router.dismissAll();
  if (href === "/(tabs)/home/account/edit") router.push(href);
  else router.push(href, { withAnchor: true });
}
