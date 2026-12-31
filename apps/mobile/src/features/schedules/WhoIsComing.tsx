import { home } from "@sm/theme";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { focusNode } from "@/a11y/focus";
import { isApiError, isNetworkError } from "@/api/client";
import {
  Button,
  Heading,
  HomeThemeProvider,
  Icon,
  makeStyles,
  Tappable,
  Text,
  useTheme,
} from "@/ui";
import type { Scope } from "./scheduleApi";
import { useTeamEventAnswers } from "./useTeamEventAnswers";
import { WhoIsComingSheet } from "./WhoIsComingSheet";
import { WhoStale } from "./WhoStale";
import { type Answers, GROUPS, type Group } from "./whoGroups";
import { WHO } from "./wording";

/** From this text size the three numbers go one to a row: "Not going" no longer fits a third of a phone. */
const STACK_FROM_FONT_SCALE = 1.3;
const COLUMNS: readonly Group[] = ["going", "not-going", "no-answer"];

const useStyles = makeStyles((t) => ({
  part: { gap: t.space.sm },
  headingRow: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "baseline" as const,
    justifyContent: "space-between" as const,
    columnGap: t.space.sm,
  },
  card: {
    backgroundColor: home.color.surface,
    borderWidth: t.size.hairline,
    borderColor: home.color.cardLine,
    borderRadius: home.radius.card,
    overflow: "hidden" as const,
  },
  numbers: { flexDirection: "row" as const },
  stacked: { flexDirection: "column" as const },
  third: { flex: 1 },
  column: {
    minHeight: t.size.minTapTarget,
    paddingVertical: t.space.sm,
    paddingHorizontal: t.space.xs,
    alignItems: "center" as const,
  },
  row: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    minHeight: t.size.minTapTarget,
    paddingVertical: t.space.xs,
    paddingHorizontal: t.space.md,
  },
  besideLine: { borderLeftWidth: t.size.hairline, borderLeftColor: home.color.cardLine },
  underLine: { borderTopWidth: t.size.hairline, borderTopColor: home.color.cardLine },
  label: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: t.space.xs,
    flexShrink: 1,
  },
  words: { flexShrink: 1 },
  see: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    gap: t.space.sm,
    minHeight: t.size.minTapTarget,
    paddingHorizontal: t.space.md,
    borderTopWidth: t.size.hairline,
    borderTopColor: home.color.barLine,
  },
  /** The loading shapes are the size of the numbers and words, so nothing jumps. */
  ghost: { flex: 1, alignItems: "center" as const, paddingVertical: t.space.sm },
  ghostBox: { justifyContent: "center" as const, height: t.type.display.lineHeight },
  ghostNumber: {
    width: t.size.minTapTarget,
    height: t.type.display.fontSize,
    borderRadius: t.radius.sm,
    backgroundColor: t.color.placeholder,
  },
  ghostWord: {
    width: t.size.minTapTarget + t.space.xl,
    height: t.space.md,
    marginVertical: t.space.xs,
    borderRadius: t.radius.sm,
    backgroundColor: t.color.placeholder,
  },
  failed: { gap: t.space.md, padding: t.space.md },
}));

type Props = { scope: Scope; eventId: string; eventName: string };

/**
 * "Who's coming" under the time card of the coach's and admin's event page (156): going, not going and no answer, and for
 * those the server sends names, a sheet listing them. Nothing at all for a cancelled or ended event (`answers: null`), or
 * once the caller may no longer read it (404 or 410): names already loaded are not kept on screen then.
 */
export function WhoIsComing(props: Props) {
  return (
    <HomeThemeProvider>
      <Part {...props} />
    </HomeThemeProvider>
  );
}

function Part({ scope, eventId, eventName }: Props) {
  const styles = useStyles();
  const query = useTeamEventAnswers(scope, eventId);
  const answers = query.data?.answers;
  const gone =
    isApiError(query.error) && (query.error.status === 404 || query.error.status === 410);
  if (gone || answers === null) return null;

  return (
    <View style={styles.part} testID="whos-coming">
      <View style={styles.headingRow}>
        <Heading level="heading" caps testID="whos-coming-heading">
          {WHO.title}
        </Heading>
        {answers ? (
          <Text variant="caption" tone="muted" testID="whos-coming-roster">
            {WHO.onRoster(answers.roster)}
          </Text>
        ) : null}
      </View>
      {answers ? (
        <Loaded
          answers={answers}
          eventName={eventName}
          stale={
            query.isError ? (
              <WhoStale error={query.error} at={query.dataUpdatedAt} testID="whos-coming-stale" />
            ) : null
          }
          sheetStale={
            query.isError ? (
              <WhoStale
                error={query.error}
                at={query.dataUpdatedAt}
                testID="whos-coming-sheet-stale"
              />
            ) : null
          }
        />
      ) : query.isError ? (
        <Failed error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Loading />
      )}
    </View>
  );
}

function Loaded({
  answers,
  eventName,
  stale,
  sheetStale,
}: {
  answers: Answers;
  eventName: string;
  stale: ReactNode;
  sheetStale: ReactNode;
}) {
  const styles = useStyles();
  const stacked = useWindowDimensions().fontScale >= STACK_FROM_FONT_SCALE;
  /** The open sheet: which group it puts on top (`null` = the usual order). */
  const [open, setOpen] = useState<{ first: Group | null } | null>(null);
  const refs = useRef<Partial<Record<Group | "see", ComponentRef<typeof View> | null>>>({});
  const opener = useRef<Group | "see">("see");
  const named = answers.names !== null;

  const show = (from: Group | "see") => {
    opener.current = from;
    setOpen({ first: from === "see" ? null : from });
  };
  const close = () => {
    setOpen(null);
    // A number that has since dropped to zero is no longer a button: "See names" takes the focus.
    focusNode(refs.current[opener.current] ?? refs.current.see);
  };

  return (
    <>
      {stale}
      <View style={styles.card}>
        <View style={stacked ? styles.stacked : styles.numbers}>
          {COLUMNS.map((group, i) => {
            const n = GROUPS[group].count(answers);
            const label = WHO.count(n, GROUPS[group].label);
            const line = i > 0 && (stacked ? styles.underLine : styles.besideLine);
            const id = `whos-coming-${group}`;
            const body = (
              <View key={group} style={stacked ? styles.row : styles.column}>
                <Count group={group} n={n} />
              </View>
            );
            return named && n > 0 ? (
              <View key={group} style={[stacked ? null : styles.third, line]}>
                <Tappable
                  ref={(node) => {
                    refs.current[group] = node;
                  }}
                  label={label}
                  hint={WHO.showsNames}
                  onPress={() => show(group)}
                  testID={id}
                >
                  {body}
                </Tappable>
              </View>
            ) : (
              <View
                key={group}
                accessible
                accessibilityLabel={label}
                style={[stacked ? null : styles.third, line]}
                testID={id}
              >
                {body}
              </View>
            );
          })}
        </View>
        {named ? (
          <Tappable
            ref={(node) => {
              refs.current.see = node;
            }}
            label={WHO.seeNames}
            onPress={() => show("see")}
            testID="whos-coming-see-names"
          >
            <View style={styles.see}>
              <View style={styles.words}>
                <Text variant="label" color="onStatusInfo">
                  {WHO.seeNames}
                </Text>
              </View>
              <Icon name="chevron" color="onStatusInfo" />
            </View>
          </Tappable>
        ) : null}
      </View>
      {open && named ? (
        <WhoIsComingSheet
          answers={answers}
          eventName={eventName}
          first={open.first}
          stale={sheetStale}
          onClose={close}
        />
      ) : null}
    </>
  );
}

/** One number with its icon and words, so it never rests on colour alone. A zero is grey. */
function Count({ group, n }: { group: Group; n: number }) {
  const styles = useStyles();
  // `onLockedMuted` is the Home look's subtle grey: the zero's.
  const color =
    n === 0
      ? "onLockedMuted"
      : group === "going"
        ? "onChosen"
        : group === "not-going"
          ? "text"
          : "textMuted";
  return (
    <>
      <Text variant="display" color={color}>
        {String(n)}
      </Text>
      <View style={styles.label}>
        <Icon name={GROUPS[group].icon} color={color} small />
        <View style={styles.words}>
          <Text variant="caption" strong color={color}>
            {GROUPS[group].label}
          </Text>
        </View>
      </View>
    </>
  );
}

function Loading() {
  const styles = useStyles();
  const stacked = useWindowDimensions().fontScale >= STACK_FROM_FONT_SCALE;
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={WHO.loading}
      accessibilityState={{ busy: true }}
      testID="whos-coming-loading"
    >
      <View style={stacked ? styles.stacked : styles.numbers}>
        {COLUMNS.map((group) => (
          <View key={group} style={styles.ghost}>
            <View style={styles.ghostBox}>
              <View style={styles.ghostNumber} />
            </View>
            <View style={styles.ghostWord} />
          </View>
        ))}
      </View>
      <View style={styles.see}>
        <View style={styles.ghostWord} />
      </View>
    </View>
  );
}

/** Only this part failed: the time and place above still show. */
function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const styles = useStyles();
  const t = useTheme();
  const offline = isNetworkError(error);
  return (
    <View style={[styles.card, styles.failed]} testID="whos-coming-error">
      <View
        style={{ flexDirection: "row", gap: t.space.sm }}
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <Icon name="alert" tone={offline ? "default" : "danger"} />
        <View style={styles.words}>
          <Text variant="label" tone={offline ? "default" : "danger"}>
            {offline ? WHO.offline : WHO.failed}
          </Text>
        </View>
      </View>
      <Button variant="secondary" label={WHO.retry} onPress={onRetry} testID="whos-coming-retry" />
    </View>
  );
}
