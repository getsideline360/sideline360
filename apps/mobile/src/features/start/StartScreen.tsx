import { onboarding as brand } from "@sm/theme";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { Stack, useIsFocused, usePreventRemove, useRouter } from "expo-router";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { chooseSeason } from "@/features/adminMode/choice";
import { ActionError } from "@/features/common/errors";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { endStartIntent } from "@/onboarding/startIntent";
import {
  Button,
  Heading,
  HomeThemeProvider,
  makeStyles,
  navyHeaderOptions,
  RadioGroup,
  RadioOption,
  Screen,
  Text,
  TextField,
} from "@/ui";
import { SetupHeader, SetupQuietButton } from "@/ui/Onboarding";
import { refreshAdmin } from "./refreshAdmin";
import { startApi, unanswered } from "./startApi";
import { START, START_ERRORS, UNANSWERED } from "./wording";

type Kind = "club" | "league";

const useStyles = makeStyles((t) => ({ fields: { padding: t.space.md, gap: t.space.md } }));

/** The choice and the name share one white card (124b from Account, 115c at first sign-in). */
function FieldsCard({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  return <View style={[card.card, styles.fields]}>{children}</View>;
}

/**
 * 051 A2: the choice, one name and Create, in the new look. Reached at the end of first sign-in (`onboarding`: the setup bar
 * with the logo, a quiet "Not now" instead of Back, 115c) or from Account (navy bar with Back, 124b). A club opens the
 * new-season wizard in admin mode, a league "Add your clubs".
 */
export function StartScreen({ onboarding = false }: { onboarding?: boolean }) {
  return (
    <HomeThemeProvider>
      <Form onboarding={onboarding} />
    </HomeThemeProvider>
  );
}

function Form({ onboarding }: { onboarding: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const headingRef = useRef<ComponentRef<typeof Heading>>(null);
  useInitialFocus(headingRef);
  const allowLeaving = usePreventRemove(onboarding, () => {});
  const focused = useIsFocused();
  const me = useQuery({ queryKey: queryKeys.me, queryFn: api.me });
  // One id per choice for as long as the form is open: a retry after a lost answer makes one.
  const [ids] = useState(() => ({ club: randomUUID(), league: randomUUID() }));
  const [kind, setKind] = useState<Kind>("club");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [made, setMade] = useState<Kind | null>(null);
  const sending = useRef(false);
  const gone = useRef(false);

  const create = useMutation({
    mutationFn: async (body: { kind: Kind; name: string }) => {
      const request = { id: ids[body.kind], name: body.name };
      if (body.kind === "club") await startApi.startClub(request);
      else await startApi.startLeague(request);
      await endStartIntent();
      if (body.kind === "club") chooseSeason(request.id, null);
      await refreshAdmin(queryClient, body.kind);
      return body.kind;
    },
    onSuccess: setMade,
    onSettled: () => {
      sending.current = false;
    },
  });

  // Onwards once `me` shows the new role (until then there is no admin mode to open), and only from this screen.
  const ready =
    made !== null &&
    ((made === "club" ? me.data?.admin.orgCount : me.data?.admin.leagueCount) ?? 0);
  useEffect(() => {
    if (!made || !ready || !focused || gone.current) return;
    gone.current = true;
    const next =
      made === "club"
        ? {
            pathname: "/(tabs)/admin/[orgId]/seasons/new" as const,
            params: { orgId: ids.club, first: "1" },
          }
        : {
            pathname: "/(tabs)/admin/league/[leagueId]/add-clubs" as const,
            params: { leagueId: ids.league, new: "1" },
          };
    if (onboarding) {
      allowLeaving?.();
      router.replace(next, { withAnchor: true });
    } else {
      // Home's stack goes back to Home first, so this form isn't found there again.
      router.dismissTo("/(tabs)/home");
      router.push(next, { withAnchor: true });
    }
  }, [made, ready, focused, onboarding, ids, router, allowLeaving]);

  const fixed = create.isPending || made !== null || unanswered(create.error);

  const submit = () => {
    if (sending.current || made) return;
    if (!name.trim()) {
      setNameError(START.nameMissing);
      return;
    }
    sending.current = true;
    create.mutate({ kind, name: name.trim() });
  };

  const skip = async () => {
    await endStartIntent();
    allowLeaving?.();
    router.replace("/(tabs)/home");
  };

  const fields = (
    <>
      {/* In the white card the two are plain rows: a box in a box otherwise. */}
      <RadioGroup label={START.choose}>
        <RadioOption
          label={START.club}
          selected={kind === "club"}
          disabled={fixed}
          onPress={() => setKind("club")}
          testID="start-kind-club"
        />
        <RadioOption
          label={START.league}
          selected={kind === "league"}
          disabled={fixed}
          onPress={() => setKind("league")}
          testID="start-kind-league"
        />
      </RadioGroup>
      <TextField
        testID="start-name"
        label={kind === "club" ? START.clubName : START.leagueName}
        value={name}
        editable={!fixed}
        onChangeText={(t) => {
          setName(t);
          setNameError(undefined);
        }}
        error={nameError}
        maxLength={100}
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </>
  );

  return (
    <Screen
      scroll
      keyboardPersistTaps
      headerless={onboarding}
      {...(onboarding ? { header: <SetupHeader />, topColor: brand.color.navy } : null)}
    >
      <Stack.Screen options={{ title: "", ...(onboarding ? null : navyHeaderOptions) }} />
      <Heading ref={headingRef} caps>
        {START.title}
      </Heading>
      <FieldsCard>{fields}</FieldsCard>
      <Text tone="muted">{START.check}</Text>
      <ActionError
        error={create.error}
        testID="start-error"
        byCode={START_ERRORS}
        onRetry={submit}
      />
      {unanswered(create.error) ? <Text tone="muted">{UNANSWERED}</Text> : null}
      <Button
        label={START.create}
        testID="start-create"
        loading={create.isPending}
        disabled={made !== null}
        onPress={submit}
      />
      {onboarding ? (
        <SetupQuietButton
          label={START.notNow}
          testID="start-not-now"
          disabled={create.isPending}
          onPress={() => void skip()}
        />
      ) : null}
    </Screen>
  );
}
