import { CHAT_UNREAD_CAP, type ChatRoomRow } from "@sm/contracts";
import { chatListTime, listAnd } from "@sm/domain";
import { home } from "@sm/theme";
import { useWindowDimensions, View } from "react-native";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { Icon, makeStyles, Tappable, Text } from "@/ui";
import { ROW_MAX_FONT_SCALE } from "@/ui/Row";
import { MaxFontScaleContext } from "@/ui/Text";
import { RoomMark } from "./RoomMark";
import { CHAT_SYSTEM_FONT_ABOVE } from "./RoomScreen";
import type { TeamKid } from "./useTeamKids";
import { CHAT } from "./wording";

const MARK = 44;

const useStyles = makeStyles((t) => ({
  card: {
    paddingTop: t.space.sm,
    paddingHorizontal: t.space.md,
    paddingBottom: t.space.md,
    gap: t.space.xs,
  },
  top: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
  },
  // Beside the marks while there is room for a name, else under them (large text on a small phone).
  names: { flexGrow: 1, flexShrink: 1, flexBasis: home.size.rowText },
  line: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    columnGap: t.space.sm,
  },
  title: { flexDirection: "row" as const, alignItems: "baseline" as const, gap: t.space.sm },
  grow: { flex: 1 },
  bottom: { flexDirection: "row" as const, alignItems: "flex-end" as const, gap: t.space.sm },
  muted: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  pill: {
    minWidth: t.space.xl,
    alignItems: "center" as const,
    paddingHorizontal: t.space.sm,
    paddingVertical: t.space.xs / 2,
    borderRadius: t.radius.full,
    backgroundColor: t.color.accent,
  },
  pillMuted: { backgroundColor: home.color.cancelledTile },
}));

/** The unread count as shown: the number, `99+` from the server's cap. */
export const unreadText = (n: number): string => (n >= CHAT_UNREAD_CAP ? "99+" : String(n));

/**
 * One chat's card (035; 118b A4): the marks of the adult's children on the team (or a group icon), the team, the children and the
 * season, the newest post as "<sender>: <preview>" (or "<sender>: Message removed") on up to two lines, its time, the unread count
 * (grey for a muted room, which also says "Muted") and "@" for an unread mention. Above 1.5x text the parts stack and the whole
 * message shows. The spoken label starts with the team and names the unread, muted and mention states.
 */
export function ChatRoomRowView({
  room,
  kids,
  onPress,
  rowRef,
}: {
  room: ChatRoomRow;
  kids: readonly TeamKid[];
  onPress: () => void;
  rowRef: (node: unknown) => void;
}) {
  const styles = useStyles();
  const { card } = useHomeCardStyles();
  const { fontScale } = useWindowDimensions();
  const id = room.teamId;
  const last = room.lastPost;
  const line = last
    ? CHAT.lastPost(
        last.senderName,
        last.removed || last.preview === null ? CHAT.removedPreview : last.preview,
      )
    : null;
  const time = last ? chatListTime(last.localDate, last.localTime, room.today) : null;
  const names = kids.length > 0 ? listAnd(kids.map((k) => k.name)) : null;
  const label = [
    room.teamName,
    names,
    room.seasonName,
    line,
    time,
    room.unread > 0 ? `${unreadText(room.unread)} unread` : null,
    room.muted ? CHAT.muted : null,
    room.mention ? CHAT.mention : null,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");
  // The room's threshold (023): from here the platform font, and the card stacks.
  const big = fontScale > CHAT_SYSTEM_FONT_ABOVE;
  const loud = room.unread > 0 && !room.muted;
  const timeText = time ? (
    <Text variant="caption" tone="muted" testID={`chat-row-time-${id}`}>
      {time}
    </Text>
  ) : null;
  const meta = (
    <View style={styles.line}>
      <Text variant="caption" tone="muted">
        {names ? `${names} · ${room.seasonName}` : room.seasonName}
      </Text>
      {room.muted ? (
        <View
          style={styles.muted}
          accessible={false}
          importantForAccessibility="no"
          testID={`chat-row-muted-${id}`}
        >
          <Icon name="bell-off" color="textMuted" small />
          <Text variant="caption" tone="muted" strong>
            {CHAT.muted}
          </Text>
        </View>
      ) : null}
    </View>
  );
  const message = line ? (
    <Text
      variant="body"
      tone={loud ? "default" : "muted"}
      strong={loud}
      {...(big ? null : { numberOfLines: 2 })}
    >
      {line}
    </Text>
  ) : null;
  const flags = (
    <>
      {room.mention ? (
        <Text variant="label" color="onStatusInfo" testID={`chat-row-mention-${id}`}>
          @
        </Text>
      ) : null}
      {room.unread > 0 ? (
        <View style={[styles.pill, room.muted && styles.pillMuted]}>
          <Text
            variant="caption"
            strong
            tone={room.muted ? "muted" : "onAccent"}
            testID={`chat-row-unread-${id}`}
          >
            {unreadText(room.unread)}
          </Text>
        </View>
      ) : null}
    </>
  );
  return (
    <MaxFontScaleContext.Provider value={ROW_MAX_FONT_SCALE}>
      <Tappable ref={rowRef} label={label} onPress={onPress} testID={`chat-room-row-${id}`}>
        <View style={[card, styles.card]}>
          <View style={styles.top}>
            <RoomMark kids={kids} size={MARK} shaped card />
            <View style={styles.names}>
              <View style={styles.title}>
                <View style={styles.grow}>
                  <Text variant="heading" caps strong={big}>
                    {room.teamName}
                  </Text>
                </View>
                {big ? null : timeText}
              </View>
              {big ? null : meta}
            </View>
          </View>
          {big ? (
            <>
              {meta}
              <View style={styles.line}>
                {timeText}
                {flags}
              </View>
              {message}
            </>
          ) : line || room.mention || room.unread > 0 ? (
            <View style={styles.bottom}>
              <View style={styles.grow}>{message}</View>
              {flags}
            </View>
          ) : null}
        </View>
      </Tappable>
    </MaxFontScaleContext.Provider>
  );
}
