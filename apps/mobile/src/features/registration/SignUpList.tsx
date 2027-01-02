import type { LinkChild, LinkFee } from "@sm/contracts";
import { formatDateRange, SPORT_LABELS } from "@sm/domain";
import type { ComponentRef, Ref } from "react";
import { View } from "react-native";
import { announce } from "@/a11y/announce";
import { SIGN_UP_FEE } from "@/features/fees/wording";
import { Button, ChecklistRow, ChildMark, Heading, makeStyles, Text } from "@/ui";
import type { RowKey, RowState } from "./checklistModel";
import { closedNote } from "./SignUpSeason";
import type { OpenPage } from "./signUpAnswers";
import { CHECKLIST, SIGN_UP } from "./wording";

const useStyles = makeStyles((t) => ({
  list: { gap: t.space.lg },
  section: { gap: t.space.xs },
  title: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.md },
  name: { flex: 1 },
  card: {
    backgroundColor: t.color.surface,
    borderRadius: t.radius.lg,
    borderWidth: t.size.hairline,
    borderColor: t.color.statusNeutral,
    overflow: "hidden" as const,
  },
  // The button drops under the fee when large text leaves it too little room.
  bar: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
  },
  next: { flexGrow: 1, flexBasis: t.size.avatar * 4 },
}));

export type SignUpListRow = { key: RowKey; state: RowState; title: string; detail: string };

/** The registration list (120a): whose sign-up, how far along it is, and a row for each thing to do. */
export function SignUpList({
  page,
  child,
  slot,
  done,
  rows,
  headingRef,
  rowRef,
  onOpen,
}: {
  page: OpenPage;
  child: LinkChild | null;
  slot: number | undefined;
  done: number;
  rows: readonly SignUpListRow[];
  headingRef: Ref<ComponentRef<typeof Text>>;
  rowRef: (key: RowKey) => (node: unknown) => void;
  onOpen: (key: RowKey) => void;
}) {
  const styles = useStyles();
  const { season } = page;
  return (
    <View style={styles.list} testID="signup-list">
      {child ? (
        <View style={styles.title}>
          {slot === undefined ? null : <ChildMark name={child.firstName} colorSlot={slot} />}
          <View style={styles.name}>
            <Heading ref={headingRef} testID="signup-season-heading">
              {CHECKLIST.registerChild(child.firstName)}
            </Heading>
            <Text tone="muted" testID="signup-progress">
              {CHECKLIST.count(done, rows.length)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          <Heading ref={headingRef} testID="signup-season-heading">
            {CHECKLIST.registerSeason(season.name)}
          </Heading>
          <Text tone="muted" testID="signup-meta">
            {`${SPORT_LABELS[season.sport]} · ${formatDateRange(season.startDate, season.endDate)}`}
          </Text>
          {page.signUpsClosed ? (
            <Text testID="signup-closed-note">{closedNote(page)}</Text>
          ) : (
            <Text tone="muted" testID="signup-closes">
              {SIGN_UP.closes(page.closeDate)}
            </Text>
          )}
          <Text tone="muted">{CHECKLIST.things(rows.length)}</Text>
        </View>
      )}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <ChecklistRow
            key={row.key}
            ref={rowRef(row.key)}
            testID={`signup-row-${row.key}`}
            title={row.title}
            detail={row.detail}
            state={row.state}
            stateWord={CHECKLIST.state[row.state]}
            number={i + 1}
            first={i === 0}
            // A locked row only says why.
            onPress={() => (row.state === "locked" ? announce(row.detail) : onOpen(row.key))}
          />
        ))}
      </View>
    </View>
  );
}

/** Under the list: the season fee when there is one, and the first row that isn't done. */
export function SignUpListBar({
  fee,
  label,
  onNext,
}: {
  fee: LinkFee | null;
  label: string;
  onNext: () => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      {fee ? (
        <View testID="signup-bar-fee">
          <Text variant="caption" tone="muted">
            {SIGN_UP_FEE.heading}
          </Text>
          <Text variant="heading">{SIGN_UP_FEE.amount(fee.amountCents)}</Text>
        </View>
      ) : null}
      <View style={styles.next}>
        <Button large label={label} testID="signup-next" onPress={onNext} />
      </View>
    </View>
  );
}
