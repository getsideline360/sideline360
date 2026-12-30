import type { ChildDetail, GuardianView, OpenInviteView } from "@sm/contracts";
import { relationshipLabel } from "@sm/domain";
import { View } from "react-native";
import { initialsOf } from "@/features/common/format";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { Avatar, Button, Icon, makeStyles, Tappable, Text } from "@/ui";

const useStyles = makeStyles((t) => ({
  row: { gap: t.space.sm, padding: t.space.md },
  person: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.md },
  text: { flex: 1, gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
  actions: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: t.space.sm },
}));

type Navigate = {
  remove: (g: GuardianView) => void;
  handOff: (g: GuardianView) => void;
  openInvite: (i: OpenInviteView) => void;
};

function guardianSubtitle(g: GuardianView): string {
  const relationship = relationshipLabel(g.relationship);
  return g.role === "managing" ? `${relationship} · Managing guardian` : relationship;
}

function GuardianRow({
  child,
  guardian,
  go,
  first,
}: {
  child: ChildDetail;
  guardian: GuardianView;
  go: Navigate;
  first: boolean;
}) {
  const card = useHomeCardStyles();
  const styles = useStyles();
  const name = `${guardian.firstName} ${guardian.lastName}`;
  const title = guardian.isMe ? `${name} (you)` : name;
  const subtitle = guardianSubtitle(guardian);
  // Controls follow `can.*` (US2-10); never on yourself, and the managing guardian can't be removed.
  const canRemove = child.can.removeGuardians && !guardian.isMe && guardian.role !== "managing";
  const canHandOff = child.can.handOff && !guardian.isMe;
  return (
    <View style={[styles.row, !first && card.divider]}>
      <View
        accessible
        accessibilityLabel={`${title}, ${subtitle}`}
        testID={`guardian-row-${guardian.guardianshipId}`}
        style={styles.person}
      >
        <Avatar initials={initialsOf(name)} label={name} />
        <View style={styles.text}>
          <Text variant="label">{title}</Text>
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        </View>
      </View>
      {canRemove || canHandOff ? (
        <View style={styles.actions}>
          {canHandOff ? (
            <Button
              variant="secondary"
              label={`Make ${guardian.firstName} managing`}
              testID={`guardian-handoff-${guardian.guardianshipId}`}
              onPress={() => go.handOff(guardian)}
            />
          ) : null}
          {canRemove ? (
            <Button
              variant="secondary"
              label={`Remove ${guardian.firstName}`}
              testID={`guardian-remove-${guardian.guardianshipId}`}
              onPress={() => go.remove(guardian)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const INVITE_PENDING_STATUS = "Invite pending";

/** The spoken label: the name, the relationship and the invite's state in words. */
function inviteLabel(invite: OpenInviteView): string {
  return `${invite.inviteeName}, ${relationshipLabel(invite.relationship)} · Invited, pending`;
}

/** One invite still open: a grey clock and words say it is waiting. It opens only for the managing guardian. */
function InviteRow({
  invite,
  first,
  onPress,
}: {
  invite: OpenInviteView;
  first: boolean;
  onPress: (() => void) | undefined;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const testID = `invite-row-${invite.inviteId}`;
  const body = (
    <View style={[styles.row, styles.person]}>
      <Avatar initials={initialsOf(invite.inviteeName)} label={invite.inviteeName} />
      <View style={styles.text}>
        <Text variant="label">{invite.inviteeName}</Text>
        <Text variant="caption" tone="muted">
          {relationshipLabel(invite.relationship)}
        </Text>
        <View style={styles.status}>
          <Icon name="clock" tone="muted" small />
          <View style={styles.grow}>
            <Text variant="caption" tone="muted">
              {INVITE_PENDING_STATUS}
            </Text>
          </View>
        </View>
      </View>
      {onPress ? <Icon name="chevron" tone="muted" /> : null}
    </View>
  );
  return (
    <View style={first ? null : card.divider}>
      {onPress ? (
        <Tappable label={inviteLabel(invite)} onPress={onPress} testID={testID}>
          {body}
        </Tappable>
      ) : (
        <View accessible accessibilityLabel={inviteLabel(invite)} testID={testID}>
          {body}
        </View>
      )}
    </View>
  );
}

/** Guardians, then the invites still open (only the managing guardian can act on those), in one card. */
export function GuardianList({ child, go }: { child: ChildDetail; go: Navigate }) {
  const card = useHomeCardStyles();
  const managing = child.myRole === "managing";
  return (
    <View style={card.card}>
      {child.guardians.map((g, index) => (
        <GuardianRow
          key={g.guardianshipId}
          child={child}
          guardian={g}
          go={go}
          first={index === 0}
        />
      ))}
      {child.openInvites.map((invite, index) => (
        <InviteRow
          key={invite.inviteId}
          invite={invite}
          first={child.guardians.length === 0 && index === 0}
          onPress={managing ? () => go.openInvite(invite) : undefined}
        />
      ))}
    </View>
  );
}
