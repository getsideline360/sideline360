import type { ChatRoomHeader } from "@sm/contracts";
import { chatTagLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { useRef } from "react";
import { View } from "react-native";
import { useFocusWhenReady } from "@/a11y/focus";
import { AlertText } from "@/features/common/errors";
import { Button, Heading, makeStyles, Sheet, SwitchRow, Text } from "@/ui";
import type { ChatPeopleData } from "./chatApi";
import { RoleTag } from "./RoleTag";
import { INFO } from "./wording";

const useStyles = makeStyles((t) => ({
  card: {
    borderRadius: home.radius.card,
    borderWidth: t.size.hairline,
    borderColor: home.color.cardLine,
    backgroundColor: t.color.surface,
    paddingHorizontal: t.space.md,
  },
  person: {
    minHeight: t.size.minTapTarget,
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: t.space.sm,
    paddingVertical: t.space.sm,
  },
  line: { borderTopWidth: t.size.hairline, borderTopColor: home.color.rowLine },
  name: { flexShrink: 1 },
}));

/**
 * Room info (spec US1-9, M2, CH11; 118a A6): the team and season, the Mute switch (FR-018; absent when the server says the adult can't
 * mute, FR-003), the Coaches by name and tag, the Admins who have posted by name, the families as a COUNT (never names, FR-026), and how
 * to reply or report (not in a read-only room, where only Copy and Report are left). Focus starts on the team name; the room returns it
 * to the header's title on Close.
 */
export function RoomInfoSheet({
  header,
  people,
  muted,
  error,
  onMute,
  onClose,
}: {
  header: ChatRoomHeader;
  people: ChatPeopleData | undefined;
  muted: boolean;
  /** Why the last change of Mute failed. */
  error: string | null;
  onMute: (next: boolean) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const headingRef = useRef(null);
  useFocusWhenReady(headingRef, true);
  return (
    <Sheet testID="chat-info" onClose={onClose} tone="page">
      <Heading ref={headingRef} level="heading" testID="chat-info-heading">
        {header.team.name}
      </Heading>
      <Text tone="muted" testID="chat-info-season">
        {header.season.name}
      </Text>
      {header.can.mute ? (
        <View style={styles.card}>
          <SwitchRow
            label={INFO.mute}
            description={INFO.muteHint}
            value={muted}
            onValueChange={onMute}
            testID="chat-info-mute"
          />
        </View>
      ) : null}
      {error ? <AlertText message={error} testID="chat-info-error" /> : null}
      {people ? (
        <>
          <Heading level="heading" caps testID="chat-info-coaches-heading">
            {INFO.coaches}
          </Heading>
          <View style={styles.card}>
            {people.coaches.map((p, i) => (
              <View
                key={p.adultId}
                style={[styles.person, i > 0 && styles.line]}
                accessible
                accessibilityLabel={`${p.name}, ${chatTagLabel(p)}`}
                testID={`chat-info-coach-${p.adultId}`}
              >
                <View style={styles.name}>
                  <Text variant="label">{p.name}</Text>
                </View>
                <RoleTag sender={p} />
              </View>
            ))}
          </View>
          {people.admins.length > 0 ? (
            <>
              <Heading level="heading" caps testID="chat-info-admins-heading">
                {INFO.admins}
              </Heading>
              <View style={styles.card}>
                {people.admins.map((p, i) => (
                  <View key={p.adultId} style={[styles.person, i > 0 && styles.line]}>
                    <Text variant="label" testID={`chat-info-admin-${p.adultId}`}>
                      {p.name}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
      <View style={[styles.card, styles.person]}>
        <Text variant="label" testID="chat-info-families">
          {INFO.families(header.familyCount)}
        </Text>
      </View>
      {header.readOnly ? null : (
        <Text variant="caption" tone="muted" testID="chat-info-hint">
          {INFO.hint}
        </Text>
      )}
      <Button variant="secondary" label={INFO.close} onPress={onClose} testID="chat-info-close" />
    </Sheet>
  );
}
