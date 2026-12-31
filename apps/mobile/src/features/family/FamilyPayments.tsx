import type { ChildRegistration, ChildSummary, NeedsYouSignUp } from "@sm/contracts";
import { childFeeLines, feeStatusLabel, formatMoney, listAnd } from "@sm/domain";
import { home } from "@sm/theme";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { signUpLine } from "@/features/children/wording";
import { FIND } from "@/features/clubs/wording";
import { LoadError } from "@/features/common/errors";
import { HomeSection, useHomeCardStyles } from "@/features/home/HomeSection";
import type { useNeedsYou } from "@/features/home/useNeedsYou";
import { NEEDS } from "@/features/home/wording";
import { ENTRY } from "@/features/waitlist/wording";
import { Button, ChildMark, makeStyles, Placeholder, Text } from "@/ui";
import { FamilyRow, IconTile, StatusLine } from "./FamilyRow";
import type { useRegistrationReads } from "./useFamilyReads";
import { FAMILY } from "./wording";

const useStyles = makeStyles((t) => ({
  part: { gap: t.space.sm },
  season: { paddingHorizontal: t.space.md, paddingVertical: t.space.sm },
  facts: { gap: t.space.xs },
}));

type Fee = NonNullable<ChildRegistration["fee"]>;
type FeeLine = { child: ChildSummary; reg: ChildRegistration; fee: Fee };

/** The fees by season (and club), the newest season first; a registration with no fee has no line. */
function seasonsOf(
  kids: readonly ChildSummary[],
  reads: ReturnType<typeof useRegistrationReads>,
): { key: string; title: string; rows: FeeLine[] }[] {
  const groups = new Map<string, { season: string; org: string; start: string; rows: FeeLine[] }>();
  kids.forEach((child, i) => {
    for (const reg of reads[i]?.data?.items ?? []) {
      if (!reg.fee) continue;
      const key = `${reg.orgName}\n${reg.seasonName}`;
      const group = groups.get(key) ?? {
        season: reg.seasonName,
        org: reg.orgName,
        start: reg.seasonStartDate,
        rows: [],
      };
      group.rows.push({ child, reg, fee: reg.fee });
      groups.set(key, group);
    }
  });
  const all = [...groups.entries()].sort(([, a], [, b]) => b.start.localeCompare(a.start));
  return all.map(([key, g]) => ({
    key,
    // Two clubs with a season of the same name are told apart by the club.
    title:
      all.filter(([, o]) => o.season === g.season).length > 1 ? `${g.season} · ${g.org}` : g.season,
    rows: g.rows,
  }));
}

function FeeRow({
  child,
  reg,
  fee,
  refFor,
  onPay,
}: FeeLine & { refFor: (id: string) => (node: unknown) => void; onPay: () => void }) {
  const styles = useStyles();
  const status = feeStatusLabel(fee.status);
  const lines = childFeeLines(fee, reg.orgName);
  // 050: the last day of the offer this sign-up came from, while unpaid.
  const payBy = fee.payBy ? ENTRY.payBy(fee.payBy) : null;
  const unpaid = fee.status === "unpaid";
  // Unpaid says so first, then today's sentence; a paid or refunded sentence already says which it is.
  const headline = unpaid ? status : (lines[0] ?? status);
  const rest = [...(unpaid ? lines : lines.slice(1)), ...(payBy ? [payBy] : [])];
  const title = FAMILY.seasonFee(child.firstName);
  return (
    <FamilyRow
      lead={
        <ChildMark
          name={child.firstName}
          colorSlot={child.colorSlot}
          size={home.size.mark}
          shaped
          grows
        />
      }
      trailing={
        fee.can.pay && fee.amountCents !== null ? (
          <Button
            ref={refFor(`family-pay-${reg.id}`)}
            label={`Pay ${formatMoney(fee.amountCents)}`}
            accessibilityLabel={`Pay ${formatMoney(fee.amountCents)}, ${title}, ${reg.seasonName}`}
            testID={`family-pay-${reg.id}`}
            onPress={onPay}
          />
        ) : null
      }
    >
      <View
        accessible
        accessibilityLabel={[title, status, ...lines, ...(payBy ? [payBy] : [])].join(". ")}
        style={styles.facts}
      >
        <Text variant="label">{title}</Text>
        <StatusLine
          icon={unpaid ? "changed" : fee.status === "paid" ? "check" : "info"}
          text={headline}
          warning={unpaid}
        />
        {rest.map((line) => (
          <Text key={line} variant="caption" tone="muted">
            {line}
          </Text>
        ))}
      </View>
    </FamilyRow>
  );
}

/** Registrations & payments (119b A2): each season's fees, then the open sign-ups, then finding a club or league. */
export function FamilyPayments({
  kids,
  reads,
  needs,
  refFor,
  opened,
}: {
  kids: readonly ChildSummary[];
  reads: ReturnType<typeof useRegistrationReads>;
  needs: ReturnType<typeof useNeedsYou>;
  refFor: (id: string) => (node: unknown) => void;
  opened: (id: string) => void;
}) {
  const router = useRouter();
  const styles = useStyles();
  const card = useHomeCardStyles();
  const seasons = seasonsOf(kids, reads);
  const signUps = (needs.data?.items ?? []).filter(
    (i): i is NeedsYouSignUp => i.kind === "season_sign_up",
  );
  const failed = [...reads, needs].filter((r) => r.isError);
  const loading = reads.some((r) => r.isPending);
  return (
    <HomeSection testID="family-payments" title={FAMILY.payments}>
      <View style={styles.part}>
        {failed[0] ? (
          <LoadError
            error={failed[0].error}
            onRetry={() => {
              for (const read of failed) void read.refetch();
            }}
          />
        ) : null}
        {loading ? <Placeholder rows={2} /> : null}
        <View style={card.card}>
          {seasons.map((season, i) => (
            <View key={season.key} style={i > 0 && card.divider}>
              <View style={styles.season}>
                <Text variant="caption" strong tone="muted" accessibilityRole="header">
                  {season.title}
                </Text>
              </View>
              {season.rows.map(({ child, reg, fee }) => (
                <View key={reg.id} style={card.divider}>
                  <FeeRow
                    child={child}
                    reg={reg}
                    fee={fee}
                    refFor={refFor}
                    onPay={() => {
                      opened(`family-pay-${reg.id}`);
                      router.push({
                        pathname: "/(tabs)/kids/[childId]/pay",
                        params: { childId: child.id, registrationId: reg.id, from: "child" },
                      });
                    }}
                  />
                </View>
              ))}
            </View>
          ))}
          {signUps.map((item, i) => {
            const id = `family-signup-${item.seasonId}`;
            const names = listAnd(item.children.map((c) => c.name));
            return (
              <View key={item.seasonId} style={(i > 0 || seasons.length > 0) && card.divider}>
                <FamilyRow
                  lead={<IconTile name="schedule" />}
                  trailing={
                    <Button
                      ref={refFor(id)}
                      variant="secondary"
                      label={NEEDS.signUpButton}
                      accessibilityLabel={NEEDS.signUpSpoken(names, item.seasonName)}
                      testID={id}
                      onPress={() => {
                        opened(id);
                        router.push({
                          pathname: "/(tabs)/kids/sign-up",
                          params: { c: item.code },
                        });
                      }}
                    />
                  }
                >
                  <Text variant="label">{signUpLine(item.seasonName, item.closeDate)}</Text>
                  <Text variant="caption" tone="muted">
                    {`${names} · ${item.orgName}`}
                  </Text>
                </FamilyRow>
              </View>
            );
          })}
          <View style={(seasons.length > 0 || signUps.length > 0) && card.divider}>
            <FamilyRow
              lead={<IconTile name="search" />}
              label={FIND.title}
              testID="kids-find"
              rowRef={refFor("kids-find")}
              onPress={() => {
                opened("kids-find");
                router.push("/(tabs)/kids/find");
              }}
            >
              <Text variant="label">{FIND.title}</Text>
            </FamilyRow>
          </View>
        </View>
      </View>
    </HomeSection>
  );
}
