import type { ChildRegistration } from "@sm/contracts";
import { childFeeLines, feeStatusLabel, feeStatusTone, formatMoney } from "@sm/domain";
import { home } from "@sm/theme";
import type { ComponentRef, RefObject } from "react";
import { View } from "react-native";
import { ENTRY } from "@/features/waitlist/wording";
import { Button, Icon, makeStyles, Text } from "@/ui";

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    padding: t.space.md,
  },
  tile: {
    minWidth: home.size.dateTile,
    minHeight: home.size.dateTile,
    borderRadius: home.radius.tile,
    backgroundColor: t.color.statusInfo,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: home.size.rowText, gap: t.space.xs / 2 },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
  grow: { flex: 1 },
  lines: { gap: t.space.xs / 2 },
}));

type Fee = NonNullable<ChildRegistration["fee"]>;

/** An icon and a colour per tone: the word beside them says the state, never the colour alone. */
const LOOK = {
  warning: { icon: "changed", color: "onStatusWarning" },
  info: { icon: "info", color: "onStatusInfo" },
  neutral: { icon: "check", color: "textMuted" },
} as const;

/**
 * The fee's status (Paid, Unpaid, Refunded) with its icon (013 FR-010, 119b: words and an icon, no pill). It is hidden from screen
 * readers: the element below it speaks the word together with the sentence, so it is never read twice.
 */
function ChildFeeStatus({ registrationId, fee }: { registrationId: string; fee: Fee }) {
  const styles = useStyles();
  const tone = feeStatusTone(fee.status);
  const look = tone === "warning" || tone === "info" ? LOOK[tone] : LOOK.neutral;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={`child-season-feestatus-${registrationId}`}
      style={styles.status}
    >
      <Icon name={look.icon} color={look.color} small />
      <View style={styles.grow}>
        <Text variant="label" color={look.color}>
          {feeStatusLabel(fee.status)}
        </Text>
      </View>
    </View>
  );
}

/**
 * The fee of one sign-up on the child sheet (013 FR-010): its state, its line, spoken as one element with the state, then Pay $150
 * when the guardian can pay by card. Not drawn when the registration has no fee. `feeRef` is where focus goes back to when the row
 * no longer has a Pay button (after "Paid. Thank you." and Done).
 */
export function ChildFeeLine({
  registrationId,
  fee,
  orgName,
  feeRef,
  payRef,
  onPay,
}: {
  registrationId: string;
  fee: Fee;
  orgName: string;
  feeRef: RefObject<ComponentRef<typeof View> | null>;
  payRef: RefObject<ComponentRef<typeof Button> | null>;
  onPay: () => void;
}) {
  const styles = useStyles();
  const status = feeStatusLabel(fee.status);
  const lines = childFeeLines(fee, orgName);
  // 050: the last day of the offer this sign-up came from, while unpaid.
  const payBy = fee.payBy ? ENTRY.payBy(fee.payBy) : null;
  return (
    <View style={styles.row}>
      <View style={styles.tile}>
        <Icon name="card" color="onStatusInfo" />
      </View>
      <View style={styles.text}>
        <ChildFeeStatus registrationId={registrationId} fee={fee} />
        <View
          ref={feeRef}
          accessible
          accessibilityLabel={[status, ...lines, ...(payBy ? [payBy] : [])].join(". ")}
          testID={`child-season-fee-${registrationId}`}
          style={styles.lines}
        >
          {lines.map((line) => (
            <Text key={line} variant="caption">
              {line}
            </Text>
          ))}
          {payBy ? (
            <Text variant="caption" testID="child-pay-by">
              {payBy}
            </Text>
          ) : null}
        </View>
      </View>
      {fee.can.pay && fee.amountCents !== null ? (
        <Button
          ref={payRef}
          label={`Pay ${formatMoney(fee.amountCents)}`}
          testID={`child-season-pay-${registrationId}`}
          onPress={onPay}
        />
      ) : null}
    </View>
  );
}
