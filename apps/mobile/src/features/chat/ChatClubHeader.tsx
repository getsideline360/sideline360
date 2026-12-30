import type { ChatRoomRow } from "@sm/contracts";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ComponentRef, Ref } from "react";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { HomeHeader, initialsOf } from "@/features/home/HomeHeader";
import type { Heading } from "@/ui";
import { CHAT } from "./wording";

const noRef = () => {};

/**
 * Opens a page of the Home tab on top of Home's root: that stack is popped first, so a second tap from Chat never leaves two
 * copies of the page. As the Admin chip: switch tabs, then pop.
 */
function openInHome(
  router: ReturnType<typeof useRouter>,
  href: "/(tabs)/home/account" | "/(tabs)/home/activity",
): void {
  router.navigate("/(tabs)/home");
  router.dismissAll();
  router.push(href, { withAnchor: true });
}

/** The club's name when every current chat is in one club, otherwise "Chat" (118b A3). */
export function firstPageTitle(current: readonly Pick<ChatRoomRow, "orgName">[]): string {
  const clubs = new Set(current.map((r) => r.orgName));
  const [only] = clubs;
  return clubs.size === 1 && only ? only : CHAT.heading;
}

/** Whether the adult has an admin role; undefined until that is known. */
export function useIsAdmin(): { isAdmin: boolean | undefined; initials: string } {
  const me = useQuery({ queryKey: queryKeys.me, queryFn: api.me });
  const admin = me.data?.admin;
  return {
    isAdmin: admin ? admin.orgCount + admin.leagueCount > 0 : me.isError ? false : undefined,
    initials: initialsOf(me.data?.profile),
  };
}

/**
 * Home's navy header on Chat's first page (118b A3). Each control opens what it opens on Home. Account and Activity live in the
 * Home tab, with its root under them; Back from there stays in that tab, so there is no opener to give focus back to.
 */
export function ChatClubHeader({
  title,
  titleRef,
}: {
  title: string;
  titleRef?: Ref<ComponentRef<typeof Heading>>;
}) {
  const router = useRouter();
  const { isAdmin, initials } = useIsAdmin();
  return (
    <HomeHeader
      idPrefix="chat"
      titleId="chat-heading"
      title={title}
      titleRef={titleRef}
      initials={initials}
      avatarRef={noRef}
      bellRef={noRef}
      adminRef={noRef}
      onAdmin={
        isAdmin
          ? () => {
              // As Home: switch tabs, then pop that stack, so admin mode opens on Season.
              router.navigate("/(tabs)/admin");
              router.dismissAll();
            }
          : undefined
      }
      onAccount={() => openInHome(router, "/(tabs)/home/account")}
      onActivity={() => openInHome(router, "/(tabs)/home/activity")}
    />
  );
}
