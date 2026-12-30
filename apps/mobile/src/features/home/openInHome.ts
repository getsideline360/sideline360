import type { useRouter } from "expo-router";

/**
 * Opens a page of the Home tab on top of Home's root, from another tab (Chat, Family): that stack is popped first, so a second
 * visit never leaves two copies of a page. As the Admin chip: switch tabs, then pop.
 */
export function openInHome(
  router: ReturnType<typeof useRouter>,
  href: "/(tabs)/home/account" | "/(tabs)/home/account/edit" | "/(tabs)/home/activity",
): void {
  router.navigate("/(tabs)/home");
  router.dismissAll();
  router.push(href, { withAnchor: true });
}
