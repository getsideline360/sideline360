import type { ChildDetails, SaveChildDetailsRequest } from "@sm/contracts";
import { CHILD_ITEMS, type ChildItem, isChildItem } from "@sm/domain";
import { home } from "@sm/theme";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Stack, useIsFocused, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useFocusWhenReady } from "@/a11y/focus";
import { isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useBackFromChildSheet } from "@/features/children/useBackFromChildSheet";
import { useChild } from "@/features/children/useChild";
import { ActionError, LoadError } from "@/features/common/errors";
import { useDiscardGuard } from "@/features/common/useDiscardGuard";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import {
  Button,
  Heading,
  HomeThemeProvider,
  Icon,
  type IconName,
  makeStyles,
  navyHeaderOptions,
  Placeholder,
  Screen,
  Text,
  useKeyboardShown,
} from "@/ui";
import {
  changesOf,
  type Edit,
  type Edits,
  editsDiffer,
  formOf,
  hiddenItem,
  type ItemErrors,
  movedSince,
  rebase,
  summaryOf,
  unsent,
} from "./detailsModel";
import { DETAILS, ITEM_LABELS } from "./detailsWording";
import { ItemFields } from "./ItemFields";
import { registrationApi } from "./registrationApi";
import { useChildDetails } from "./useRegistrationQueries";

const useStyles = makeStyles((t) => ({
  item: { padding: t.space.md, gap: t.space.sm },
  // The item being changed: a pale blue ground with a blue edge.
  open: {
    backgroundColor: t.color.statusInfo,
    borderLeftWidth: t.space.xs,
    borderLeftColor: t.color.accent,
  },
  // The first and last items keep the card's round corners under their tint.
  first: { borderTopLeftRadius: home.radius.card, borderTopRightRadius: home.radius.card },
  last: { borderBottomLeftRadius: home.radius.card, borderBottomRightRadius: home.radius.card },
  head: { gap: t.space.xs },
  buttons: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: t.space.sm },
  line: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.xs },
  grow: { flex: 1 },
  footer: { gap: t.space.sm },
  notice: {
    backgroundColor: t.color.surface,
    borderWidth: t.size.hairline,
    borderColor: home.color.changedEdge,
    borderRadius: t.radius.md,
    padding: t.space.md,
  },
}));

/** The items that share a white card (119c): address; the two contacts; health, doctor and insurance; school. */
const GROUPS: readonly (readonly ChildItem[])[] = [
  ["address"],
  ["contact_1", "contact_2"],
  ["health", "doctor", "insurance"],
  ["school"],
];

/** A line of words with its icon: never colour alone. `warning` is amber and bold, `muted` grey. */
function IconLine({
  icon,
  text,
  look = "default",
  variant = "body",
  testID,
  alert = false,
}: {
  icon: IconName;
  text: string;
  look?: "default" | "muted" | "warning";
  variant?: "body" | "caption";
  testID?: string;
  alert?: boolean;
}) {
  const styles = useStyles();
  const color = look === "warning" ? "onStatusWarning" : look === "muted" ? "textMuted" : "text";
  return (
    <View style={styles.line}>
      <Icon name={icon} color={color} small />
      <View style={styles.grow}>
        <Text
          variant={variant}
          color={color}
          strong={look === "warning"}
          testID={testID}
          {...(alert ? { accessibilityRole: "alert" as const } : null)}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

/** The child's details (047, A4): any guardian sees, changes or clears each item. New look since 119c. */
export function ChildDetailsScreen({ childId }: { childId: string }) {
  return (
    <HomeThemeProvider>
      <Page childId={childId} />
    </HomeThemeProvider>
  );
}

function Page({ childId }: { childId: string }) {
  const child = useChild(childId);
  const query = useChildDetails(childId);
  const back = useBackFromChildSheet();
  const header = <Stack.Screen options={{ title: DETAILS.row, ...navyHeaderOptions, ...back }} />;
  if (query.data && child.data)
    return (
      <>
        {header}
        <Form
          childId={childId}
          firstName={child.data.firstName}
          details={query.data}
          reload={async () => (await query.refetch()).data}
        />
      </>
    );
  return (
    <Screen scroll>
      {header}
      {query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.isPending || child.isPending ? <Placeholder /> : null}
    </Screen>
  );
}

function Form({
  childId,
  firstName,
  details,
  reload,
}: {
  childId: string;
  firstName: string;
  details: ChildDetails;
  reload: () => Promise<ChildDetails | undefined>;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const keyboardShown = useKeyboardShown();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Edits>({});
  const [errors, setErrors] = useState<ItemErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [changed, setChanged] = useState<readonly ChildItem[]>([]);
  const [done, setDone] = useState(false);
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  useFocusWhenReady(headingRef, true);

  const dirty = !done && editsDiffer(details, edits);
  const { dialog } = useDiscardGuard(dirty);
  // Leave once the "dirty" guard has dropped (state is flushed), so saving never asks to discard.
  const focused = useIsFocused();
  useEffect(() => {
    if (done && focused) router.back();
  }, [done, focused, router]);
  const latest = useRef(edits);
  latest.current = edits;

  /** Puts what was typed on top of what is stored now, and marks what someone else changed. */
  const settleOn = (fresh: ChildDetails) => {
    const now = latest.current;
    const moved = movedSince(
      fresh,
      Object.fromEntries(CHILD_ITEMS.flatMap((i) => (now[i] ? [[i, now[i].version]] : []))),
    );
    setEdits(rebase(fresh, now));
    setChanged(moved);
    return moved;
  };

  const save = useMutation({
    mutationFn: ({ items }: { items: SaveChildDetailsRequest["items"]; sent: Edits }) =>
      registrationApi.saveChildDetails(childId, { items }),
    // The values sent are not kept once the screen is gone.
    gcTime: 0,
    onSuccess: (saved, { sent }) => {
      queryClient.setQueryData(queryKeys.childDetails(childId), saved);
      queryClient.setQueryData(queryKeys.childDetailsSheet(childId), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(childId) });
      const later = unsent(sent, latest.current, saved);
      setEdits(later);
      setChanged([]);
      // Something typed while it was saving keeps the page open.
      if (!editsDiffer(saved, later)) setDone(true);
    },
    onError: async (error) => {
      if (isApiError(error, "edit_conflict")) {
        const fresh = await reload();
        if (!fresh) return;
        const moved = settleOn(fresh);
        setNotice(DETAILS.detailsChanged(moved.map((i) => ITEM_LABELS[i])));
      } else if (isApiError(error, "address_hidden")) {
        const fresh = await reload();
        if (fresh) settleOn(fresh);
        setNotice(DETAILS.nowHidden);
      } else if (isApiError(error, "validation_failed")) {
        const bad: Partial<Record<ChildItem, Record<string, string>>> = {};
        for (const key of Object.keys(error.fields ?? {}))
          if (isChildItem(key)) bad[key] = { _: DETAILS.checkItem };
        setErrors(bad);
      }
    },
  });

  const submit = () => {
    const found = changesOf(details, edits);
    setErrors(found.errors);
    setNotice(null);
    if (Object.keys(found.errors).length > 0) return;
    if (Object.keys(found.items).length === 0) {
      router.back();
      return;
    }
    save.mutate({ items: found.items, sent: edits });
  };

  const put = (item: ChildItem, edit: Edit | undefined) => {
    setEdits((all) => {
      const next = { ...all };
      if (edit) next[item] = edit;
      else delete next[item];
      return next;
    });
    setErrors((all) => ({ ...all, [item]: undefined }));
  };

  const handled =
    isApiError(save.error, "edit_conflict") || isApiError(save.error, "address_hidden");
  const itemView = (item: ChildItem, index: number, count: number) => {
    const stored = details.items[item];
    const edit = edits[item];
    const version = stored?.version ?? null;
    const shared = details.hiddenFrom.filter(
      (h) => item === "address" || (item === "school" && h.school),
    );
    const hidden = hiddenItem(details, item);
    return (
      <View
        key={item}
        testID={`details-item-${item}`}
        style={[
          styles.item,
          index > 0 && card.divider,
          edit?.form ? styles.open : null,
          edit?.form && index === 0 ? styles.first : null,
          edit?.form && index === count - 1 ? styles.last : null,
        ]}
      >
        <View style={styles.head}>
          <Text variant="label">{ITEM_LABELS[item]}</Text>
          {hidden ? (
            <IconLine
              icon="eye-off"
              text={DETAILS.hidden(details.hidden?.orgNames ?? [])}
              testID={`details-${item}-hidden`}
            />
          ) : null}
          {!hidden && item === "address" && details.seenBy.length > 0 ? (
            <IconLine
              icon="eye"
              look="muted"
              variant="caption"
              text={DETAILS.seenBy(details.seenBy)}
              testID="details-address-seen-by"
            />
          ) : null}
          {hidden
            ? null
            : shared.map((h) => (
                <IconLine
                  key={`${h.guardianName}-${h.orgName}`}
                  icon="eye-off"
                  look="muted"
                  variant="caption"
                  text={DETAILS.hiddenFrom(h.guardianName, h.orgName)}
                  testID={`details-${item}-hidden-from`}
                />
              ))}
          {!hidden && changed.includes(item) ? (
            <IconLine
              icon="changed"
              look="warning"
              variant="caption"
              text={DETAILS.savedNow(stored ? summaryOf(item, stored.value) : DETAILS.notGiven)}
              testID={`details-${item}-saved-now`}
            />
          ) : null}
          {hidden || edit?.form ? null : edit ? (
            <IconLine icon="delete" look="muted" variant="caption" text={DETAILS.willClear} />
          ) : (
            <Text testID={`details-${item}-summary`} tone={stored ? "default" : "muted"}>
              {stored ? summaryOf(item, stored.value) : DETAILS.notGiven}
            </Text>
          )}
        </View>
        {!hidden && edit?.form ? (
          <ItemFields
            item={item}
            form={edit.form}
            errors={errors[item]}
            onChange={(form) => put(item, { version: edit.version, form })}
          />
        ) : null}
        {hidden ? null : (
          <View style={styles.buttons}>
            {edit ? (
              <Button
                variant="secondary"
                label={DETAILS.undo}
                accessibilityLabel={`${DETAILS.undo}, ${ITEM_LABELS[item]}`}
                testID={`details-${item}-undo`}
                onPress={() => put(item, undefined)}
              />
            ) : (
              <Button
                variant="secondary"
                label={stored ? DETAILS.change : DETAILS.add}
                accessibilityLabel={`${stored ? DETAILS.change : DETAILS.add}, ${ITEM_LABELS[item]}`}
                testID={`details-${item}-change`}
                onPress={() => put(item, { version, form: formOf(item, stored?.value ?? null) })}
              />
            )}
            {stored && edit?.form !== null ? (
              <Button
                variant="secondary"
                label={DETAILS.clear}
                accessibilityLabel={`${DETAILS.clear}, ${ITEM_LABELS[item]}`}
                testID={`details-${item}-clear`}
                onPress={() => put(item, { version: edit?.version ?? version, form: null })}
              />
            ) : null}
          </View>
        )}
      </View>
    );
  };

  return (
    <Screen
      scroll
      keyboardPersistTaps
      // With the keyboard up Save sits at the end of the page, never behind the keyboard.
      footerFloats={!keyboardShown}
      footer={
        <View style={styles.footer}>
          <ActionError
            error={handled ? null : save.error}
            testID="details-save-error"
            onRetry={submit}
          />
          <Button
            label={DETAILS.save}
            testID="details-save"
            disabled={!dirty}
            loading={save.isPending}
            onPress={submit}
          />
        </View>
      }
    >
      <Heading ref={headingRef} caps>
        {DETAILS.title(firstName)}
      </Heading>
      {notice ? (
        <View style={styles.notice}>
          <IconLine icon="changed" look="warning" text={notice} testID="details-notice" alert />
        </View>
      ) : null}
      {GROUPS.map((group) => (
        <View key={group[0]} style={card.card}>
          {group.map((item, index) => itemView(item, index, group.length))}
        </View>
      ))}
      {dialog}
    </Screen>
  );
}
