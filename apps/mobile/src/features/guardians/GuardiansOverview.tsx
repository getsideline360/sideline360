import type { ChildDetail, ChildSummary } from "@sm/contracts";
import { relationshipLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { useQuery } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { type ComponentRef, useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { LoadError } from "@/features/common/errors";
import { useChildReads } from "@/features/family/useFamilyReads";
import { FAMILY } from "@/features/family/wording";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { useOpeners } from "@/features/home/useOpeners";
import {
  ChildMark,
  Heading,
  HomeThemeProvider,
  Icon,
  makeStyles,
  navyHeaderOptions,
  Placeholder,
  Screen,
  Tappable,
  Text,
  TRAILING_BELOW_FONT_SCALE,
} from "@/ui";

const useStyles = makeStyles((t) => ({
  head: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
    padding: t.space.md,
  },
  grow: { flex: 1 },
  line: { paddingHorizontal: t.space.md, paddingVertical: t.space.sm, gap: t.space.xs },
  invite: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: t.space.xs },
  shrink: { flexShrink: 1 },
  body: { padding: t.space.md },
}));

/** A child's guardians and waiting invites, as words: the card opens the page where they are changed. */
function peopleOf(detail: ChildDetail) {
  return {
    guardians: detail.guardians.map((g) => {
      const name = `${g.firstName} ${g.lastName}`;
      const relationship = relationshipLabel(g.relationship);
      return {
        id: g.guardianshipId,
        name: g.isMe ? FAMILY.you(name) : name,
        note: g.role === "managing" ? `${relationship} · ${FAMILY.managing}` : relationship,
      };
    }),
    invites: detail.openInvites.map((i) => ({
      id: i.inviteId,
      name: i.inviteeName,
      note: relationshipLabel(i.relationship),
    })),
  };
}

function ChildCard({
  child,
  read,
  rowRef,
  onOpen,
}: {
  child: ChildSummary;
  read: ReturnType<typeof useChildReads>[number] | undefined;
  rowRef: (node: unknown) => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const { fontScale } = useWindowDimensions();
  const title = FAMILY.childGuardians(child.firstName);
  const testID = `guardians-child-${child.id}`;
  const people = read?.data && !read.isError ? peopleOf(read.data) : null;
  const head = (
    <View style={styles.head}>
      <ChildMark
        name={child.firstName}
        colorSlot={child.colorSlot}
        size={fontScale >= TRAILING_BELOW_FONT_SCALE ? home.size.mark : home.size.dateTile}
        shaped
        grows
      />
      <View style={styles.grow}>
        <Text variant="label">{title}</Text>
      </View>
      {people ? <Icon name="chevron" tone="muted" small /> : null}
    </View>
  );
  if (!people) {
    return (
      <View testID={testID} style={card.card}>
        {head}
        <View style={styles.body}>
          {read?.isError ? (
            <LoadError error={read.error} onRetry={() => void read.refetch()} />
          ) : (
            <Placeholder rows={2} />
          )}
        </View>
      </View>
    );
  }
  const spoken = [
    title,
    ...people.guardians.map((g) => `${g.name}, ${g.note}`),
    ...people.invites.map((i) => `${i.name}, ${i.note}, ${FAMILY.invited}`),
  ].join(". ");
  return (
    <View style={card.card}>
      <Tappable ref={rowRef} label={spoken} onPress={onOpen} testID={testID}>
        {head}
        {people.guardians.map((g) => (
          <View key={g.id} style={[styles.line, card.divider]}>
            <Text>{g.name}</Text>
            <Text variant="caption" tone="muted">
              {g.note}
            </Text>
          </View>
        ))}
        {people.invites.map((i) => (
          <View key={i.id} style={[styles.line, card.divider]}>
            <Text>{i.name}</Text>
            <Text variant="caption" tone="muted">
              {i.note}
            </Text>
            <View style={styles.invite}>
              <Icon name="clock" tone="muted" small />
              <View style={styles.shrink}>
                <Text variant="caption" tone="muted">
                  {FAMILY.invited}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </Tappable>
    </View>
  );
}

function Overview() {
  const router = useRouter();
  const titleRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(titleRef);
  const { refFor, opened } = useOpeners(titleRef);
  const kids = useQuery({ queryKey: queryKeys.children, queryFn: api.listChildren });
  useRefreshOnFocus(kids.refetch);
  const children = kids.data?.children ?? [];
  const reads = useChildReads(children.map((c) => c.id));
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: FAMILY.guardians, ...navyHeaderOptions }} />
      <Heading ref={titleRef} level="title" caps>
        {FAMILY.guardians}
      </Heading>
      {kids.isError ? <LoadError error={kids.error} onRetry={() => void kids.refetch()} /> : null}
      {kids.isPending ? <Placeholder /> : null}
      {children.map((child, i) => (
        <ChildCard
          key={child.id}
          child={child}
          read={reads[i]}
          rowRef={refFor(child.id)}
          onOpen={() => {
            opened(child.id);
            router.push({
              pathname: "/(tabs)/kids/[childId]/guardians",
              params: { childId: child.id },
            });
          }}
        />
      ))}
    </Screen>
  );
}

export function GuardiansOverview() {
  return (
    <HomeThemeProvider>
      <Overview />
    </HomeThemeProvider>
  );
}
