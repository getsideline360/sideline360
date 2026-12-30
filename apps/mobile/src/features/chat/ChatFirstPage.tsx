import type { ChatRoomRow } from "@sm/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useIsFocused, useNavigation } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { queryKeys } from "@/api/keys";
import { ChatClubHeader, firstPageTitle } from "./ChatClubHeader";
import { useConsentAsking } from "./ChatConsentGate";
import { ChatListScreen } from "./ChatListScreen";
import type { chatApi } from "./chatApi";
import { showFirstPageRoom } from "./firstPageRoom";
import { useChatNotice } from "./lostAccess";
import { RoomScreen } from "./RoomScreen";
import { useChatRooms } from "./useChatRooms";

/** The team whose chat is the first page: the one current chat. null: the list (several, or none). */
const soleTeam = (current: readonly ChatRoomRow[]): string | null =>
  current.length === 1 ? (current[0]?.teamId ?? null) : null;

/**
 * The Chat tab's first page (118b A1, A2): the list, or with one current chat that team's room. Archived chats don't count.
 *
 * The choice is held, so a read of the rooms never swaps the page under the user. It is made when the page is first in front, and
 * again on arriving from another tab; never on Back, which would show the room just left a second time. Until it is first in
 * front (under a room opened by a push or a link) no room is mounted here. A lost room's sentence always shows on the list.
 */
export function ChatFirstPage() {
  const qc = useQueryClient();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const rooms = useChatRooms();
  const notice = useChatNotice();
  const { asking, recheck } = useConsentAsking();
  const current = rooms.data?.active;
  const sole = current ? soleTeam(current) : null;

  /** undefined: not chosen yet; null: the list; else the team whose room is the page. */
  const [held, setHeld] = useState<string | null | undefined>(undefined);
  if (notice !== null) {
    if (held !== null) setHeld(null);
  } else if (held === undefined && focused && current && current.length > 0 && !rooms.isFetching) {
    // A room waits for the consent asks; a list never does (034).
    if (sole === null || !asking) setHeld(sole);
  }

  // `away`: the tab was left with this page on top, and nothing has been opened over it since.
  const away = useRef(false);
  /** Counts the times the tab was left; `holdLive` stays on until the consent asks are read again on the way back. */
  const leaves = useRef(0);
  const [holdLive, setHoldLive] = useState(false);
  useEffect(() => {
    const covered = () => (navigation.getState()?.routes.length ?? 1) > 1;
    const left = navigation.getParent()?.addListener("blur" as never, () => {
      leaves.current += 1;
      setHoldLive(true);
      away.current = !covered();
    });
    // A push while the tab is away (a notification) means Back will return here, which never chooses the page again.
    const moved = navigation.addListener("state" as never, () => {
      if (covered()) away.current = false;
    });
    return () => {
      left?.();
      moved();
    };
  }, [navigation]);

  const first = useRef(true);
  const { refetch } = rooms;
  useFocusEffect(
    useCallback(() => {
      const opening = first.current && leaves.current === 0;
      first.current = false;
      if (opening) return;
      const arrived = away.current;
      away.current = false;
      const left = leaves.current;
      void Promise.all([refetch({ cancelRefetch: false }), recheck()]).then(([{ data }, due]) => {
        // A prompt is about to stand in place of the page, or the tab has been left again.
        if (due || left !== leaves.current) return;
        setHoldLive(false);
        if (!arrived || !data) return;
        setHeld(data.active.length === 0 ? undefined : soleTeam(data.active));
      });
    }, [refetch, recheck]),
  );

  // A notification for the first page's team opens here, afresh at its post (the draft is kept in `drafts.ts`).
  const [post, setPost] = useState<{ teamId: string; at: string; n: number } | null>(null);
  useEffect(() => {
    if (typeof held !== "string") return;
    return showFirstPageRoom(held, (at) =>
      setPost((p) => ({ teamId: held, at, n: (p?.n ?? 0) + 1 })),
    );
  }, [held]);
  if (post !== null && post.teamId !== held) setPost(null);

  useEffect(() => {
    if (notice !== null) void qc.invalidateQueries({ queryKey: queryKeys.chatRooms, exact: true });
  }, [notice, qc]);

  if (typeof held === "string")
    return (
      <RoomScreen
        key={`${held}:${post?.n ?? 0}`}
        teamId={held}
        context="chat"
        at={post?.at}
        firstPage={{
          bar: <ChatClubHeader title={firstPageTitle(current ?? [])} />,
          holdLive,
          // The lost room leaves the cached list at once, so the list never shows it.
          onLost: () =>
            qc.setQueryData<Awaited<ReturnType<typeof chatApi.rooms>>>(
              queryKeys.chatRooms,
              (data) =>
                data ? { ...data, active: data.active.filter((r) => r.teamId !== held) } : data,
            ),
        }}
      />
    );
  // One current chat and no choice yet: the loading shapes, not a list of one that would be swapped away.
  return <ChatListScreen waiting={held === undefined && sole !== null} />;
}
