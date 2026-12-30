import { listAnd } from "@sm/domain";
import { home } from "@sm/theme";
import { useWindowDimensions, View } from "react-native";
import { IconButton, makeStyles, Tappable, Text } from "@/ui";
import type { ChatPeopleData } from "./chatApi";
import { RoomMark } from "./RoomMark";
import type { TeamKid } from "./useTeamKids";
import { ROOM } from "./wording";

const MARK = 36;
/** Above this text size the mark goes, so the team's name keeps its room (the subtitle still names the child). */
const MARK_MAX_FONT_SCALE = 1.5;

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.sm,
    paddingHorizontal: t.space.md,
    paddingTop: t.space.xs,
    paddingBottom: t.space.sm,
    borderBottomWidth: t.size.hairline,
    borderBottomColor: home.color.cardLine,
    backgroundColor: t.color.surface,
  },
  // With no Back, the team lines up with the page's side padding.
  noBack: { paddingLeft: t.space.lg },
  names: { flex: 1 },
}));

/** "Leo's team · 14 people" for a parent, "Team chat · 14 people" for the others; the people part once they are read. */
export function subtitleOf(
  people: ChatPeopleData | undefined,
  kids: readonly Pick<TeamKid, "name">[] = [],
): string {
  const whose = kids.length > 0 ? ROOM.teamOf(listAnd(kids.map((k) => k.name))) : ROOM.teamChat;
  return people
    ? ROOM.people(whose, people.coaches.length + people.admins.length + people.families.length)
    : whose;
}

/**
 * The room's own header (035, G-3): Back, the children's marks (or the group icon), the team and its subtitle, and info. There from the
 * first moment, whatever has been read: `name` is the list's until the room answers (034), null when the app doesn't have it yet;
 * No `onBack` (the Chat tab's first page, 118b): no Back button. `onInfo` is null until the room has answered. The name opens Room info too, and takes focus when that closes.
 */
export function RoomHeader({
  name,
  loading,
  people,
  kids,
  titleRef,
  onBack,
  onInfo,
}: {
  name: string | null;
  loading: boolean;
  people: ChatPeopleData | undefined;
  kids: readonly TeamKid[];
  titleRef: (node: unknown) => void;
  onBack?: (() => void) | undefined;
  onInfo: () => void;
}) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  // In the platform font (large text) the heading needs its weight; Anton has its own.
  const strong = fontScale > MARK_MAX_FONT_SCALE;
  return (
    <View style={[styles.row, !onBack && styles.noBack]}>
      {onBack ? (
        <IconButton
          icon="back"
          look="surface"
          label={ROOM.back}
          onPress={onBack}
          testID="chat-room-back"
        />
      ) : null}
      {name !== null && fontScale <= MARK_MAX_FONT_SCALE ? (
        <RoomMark kids={kids} size={MARK} shaped />
      ) : null}
      <View style={styles.names}>
        {name === null ? null : loading ? (
          <Text variant="heading" caps strong={strong} testID="chat-room-loading-title">
            {name}
          </Text>
        ) : (
          <Tappable
            ref={titleRef}
            label={name}
            hint={ROOM.roomInfo}
            onPress={onInfo}
            testID="chat-room-title"
          >
            <Text variant="heading" caps strong={strong}>
              {name}
            </Text>
          </Tappable>
        )}
        {name === null ? null : (
          <Text variant="caption" tone="muted" testID="chat-room-subtitle">
            {subtitleOf(people, kids)}
          </Text>
        )}
      </View>
      {loading ? null : (
        <IconButton
          icon="info"
          look="surface"
          label={ROOM.roomInfo}
          onPress={onInfo}
          testID="chat-room-info"
        />
      )}
    </View>
  );
}
