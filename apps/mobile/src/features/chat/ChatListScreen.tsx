import type { ChatRoomRow } from "@sm/contracts";
import { home } from "@sm/theme";
import { useQuery } from "@tanstack/react-query";
import { Stack, useRouter, useScrollToTop } from "expo-router";
import { type ComponentRef, useCallback, useRef } from "react";
import { type ScrollView, View } from "react-native";
import { useFocusWhenReady, useReturnFocus } from "@/a11y/focus";
import { isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { LoadError, retryTransient } from "@/features/common/errors";
import {
  EmptyState,
  type Heading,
  HomeThemeProvider,
  makeStyles,
  Placeholder,
  Screen,
  SystemFontAbove,
  Text,
} from "@/ui";
import { ChatClubHeader, firstPageTitle, useIsAdmin } from "./ChatClubHeader";
import { ChatRoomRowView } from "./ChatRoomRowView";
import { chatApi } from "./chatApi";
import { useChatNotice } from "./lostAccess";
import { CHAT_SYSTEM_FONT_ABOVE } from "./RoomScreen";
import { useChatRooms } from "./useChatRooms";
import { useTeamKids } from "./useTeamKids";
import { CHAT } from "./wording";

const useStyles = makeStyles((t) => ({
  list: { gap: t.space.sm },
}));

/**
 * The Chat tab's list (spec US1-1, US1-2; CH1; 118b A3, A4, A7): Home's navy header, then one card per current chat, most recent
 * post first. Archived chats are not shown. Focus starts on the header's title; coming back from a room focuses the card that was
 * opened. The list and the badge are read again when the tab is focused. With no current chat one sentence shows, longer for an
 * admin; a room the adult just lost shows its sentence once. `waiting`: the first page isn't chosen yet, so loading shapes only.
 */
export function ChatListScreen({ waiting = false }: { waiting?: boolean }) {
  return (
    <HomeThemeProvider>
      <SystemFontAbove scale={CHAT_SYSTEM_FONT_ABOVE}>
        <ChatList waiting={waiting} />
      </SystemFontAbove>
    </HomeThemeProvider>
  );
}

function ChatList({ waiting }: { waiting: boolean }) {
  const styles = useStyles();
  const router = useRouter();
  const rooms = useChatRooms();
  const badge = useQuery({
    queryKey: queryKeys.chatBadge,
    queryFn: chatApi.badge,
    retry: retryTransient,
  });
  const { refetch: refetchRooms } = rooms;
  const { refetch: refetchBadge } = badge;
  const refresh = useCallback(() => {
    void refetchRooms();
    void refetchBadge();
  }, [refetchRooms, refetchBadge]);
  useRefreshOnFocus(refresh);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const headingRef = useRef<ComponentRef<typeof Heading>>(null);
  useFocusWhenReady(headingRef, true);
  const remember = useReturnFocus(headingRef);
  const rowRefs = useRef(new Map<string, { current: unknown }>());
  const notice = useChatNotice();

  const data = waiting ? undefined : rooms.data;
  const current: ChatRoomRow[] = data?.active ?? [];
  const { isAdmin } = useIsAdmin();
  const open = (teamId: string) => {
    const holder = rowRefs.current.get(teamId);
    if (holder) remember(holder);
    router.push({ pathname: "/(tabs)/chat/[teamId]", params: { teamId } });
  };
  const rowRef = (teamId: string) => (node: unknown) => {
    let holder = rowRefs.current.get(teamId);
    if (!holder) {
      holder = { current: null };
      rowRefs.current.set(teamId, holder);
    }
    holder.current = node;
  };
  // After the rooms, so the list never waits for it (034).
  const { kids } = useTeamKids(data !== undefined);
  const failed = rooms.isError && !isApiError(rooms.error, "not_found");

  return (
    <Screen
      scroll
      scrollRef={scrollRef}
      headerless
      topColor={home.color.navy}
      header={<ChatClubHeader title={firstPageTitle(current)} titleRef={headingRef} />}
    >
      {/* The clock reads light over the navy header, as on Home. */}
      <Stack.Screen options={{ statusBarStyle: "light" }} />
      {notice ? <Text testID="chat-notice">{notice}</Text> : null}
      {failed ? (
        <View testID="chat-error">
          <LoadError error={rooms.error} onRetry={() => void rooms.refetch()} />
        </View>
      ) : null}
      {data && current.length === 0 && isAdmin !== undefined ? (
        <EmptyState testID="chat-empty" title={isAdmin ? CHAT.empty : CHAT.emptyNoAdmin} />
      ) : null}
      {waiting || rooms.isPending ? <Placeholder kind="cards" /> : null}
      {data ? (
        <View style={styles.list} testID="chat-list">
          {current.map((room) => (
            <ChatRoomRowView
              key={room.teamId}
              room={room}
              kids={kids.get(room.teamId) ?? []}
              rowRef={rowRef(room.teamId)}
              onPress={() => open(room.teamId)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
