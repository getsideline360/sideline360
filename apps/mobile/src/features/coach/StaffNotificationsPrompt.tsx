import { onboarding } from "@sm/theme";
import { useNavigation } from "expo-router";
import { useLayoutEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { ADULT_KEYS, setAdultSecure } from "@/auth/secure-storage";
import { currentAdultId } from "@/auth/session";
import { AlertText } from "@/features/common/errors";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { recordStaffNoticesConsent, STAFF_CONSENT_VERSIONS } from "@/push/registration";
import { Button, Heading, HomeThemeProvider, makeStyles, Screen, Text } from "@/ui";
import { SetupHeader } from "@/ui/Onboarding";
import { ALERTS_PROMPT, INVITE_ORG_ALERTS_PROMPT, TEAMS_PROMPT } from "./wording";

/** Remember on this phone that this adult has answered, yes or no (asked once per adult per phone; plan D19). */
async function markAnswered(variant: Variant): Promise<void> {
  const adult = await currentAdultId();
  if (!adult) return;
  await setAdultSecure(ADULT_KEYS.staffPushPromptAnswered, adult, "true");
  await setAdultSecure(ADULT_KEYS.staffPushPromptVersion, adult, STAFF_CONSENT_VERSIONS[variant]);
}

type Variant = "invite_org" | "teams";

const useStyles = makeStyles((t) => ({
  card: { padding: t.space.md, gap: t.space.sm },
  actions: { gap: t.space.sm },
}));

const COPY = {
  invite_org: {
    ...INVITE_ORG_ALERTS_PROMPT,
    allow: TEAMS_PROMPT.allow,
    notNow: TEAMS_PROMPT.notNow,
  },
  teams: TEAMS_PROMPT,
} as const;

/** Test ids: the org-wide variant is "the ask after Accept". */
const ID_PREFIX = { invite_org: "invite", teams: "teams" } as const;

/**
 * The staff-alerts ask (FR-025, Principle VII; plan D19), one component in two places. Variant `teams` (`push.staff_notices.v3`) is shown on the
 * acceptance screen right after a team role's Accept, and on the first Teams-tab open; `invite_org` after an org-wide role's Accept
 * (`push.staff_notices.invite_org.v2`, no teams). Says what is sent before the phone's own permission
 * is asked, then records the answer under purpose `staff_notices`. Either answer marks the adult as asked on this phone
 * (`ADULT_KEYS.staffPushPromptAnswered`) and stores the wording version they answered (`staffPushPromptVersion`) and calls `onDone`; a failed "Turn on alerts" stays here with an error so the
 * person can try again. The caller shows this only when push is available. Focus: the heading.
 *
 * The look (209, "Pop-up pages" in docs/design.md; `specs/209-alerts-question-look/mockup.html`): the question and its explanation in
 * one white card, the two answers under it. With `root` it draws the navy bar with the logo itself, with no X and no Back (the page
 * needs an answer), and sets the clock light while it shows; under a page's own bar it draws none.
 */
export function StaffNotificationsPrompt(props: Props) {
  return (
    <HomeThemeProvider>
      <Question {...props} />
    </HomeThemeProvider>
  );
}

type Props = {
  variant: Variant;
  onDone: () => void;
  /** No bar is drawn above this (a tab's root, the invite pop-up): it draws the navy bar. A pushed page keeps its own header. */
  root?: boolean;
};

function Question({ variant, onDone, root = false }: Props) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const navigation = useNavigation();
  const headingRef = useRef(null);
  useInitialFocus(headingRef);
  // The clock reads light over the navy bar. A screen option, because iOS takes the style from the screen in front; it is put
  // cleared when the question leaves, before the page that follows sets its own (unset, the clock is the app's usual dark, or
  // what that page's own bar asks for).
  useLayoutEffect(() => {
    if (!root) return;
    navigation.setOptions({ statusBarStyle: "light" });
    return () => navigation.setOptions({ statusBarStyle: undefined });
  }, [navigation, root]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = COPY[variant];
  const prefix = ID_PREFIX[variant];

  const finish = async () => {
    await markAnswered(variant);
    onDone();
  };

  const allow = async () => {
    setFailed(false);
    setBusy(true);
    try {
      await recordStaffNoticesConsent(true, variant); // an OS "no" is recorded as the user's no and returns false
    } catch {
      setBusy(false);
      setFailed(true);
      return;
    }
    setBusy(false);
    await finish();
  };

  const later = async () => {
    try {
      await recordStaffNoticesConsent(false, variant);
    } catch {
      // No record means no push, which is what "no" asks for.
    }
    await finish();
  };

  return (
    <Screen
      scroll
      testID={`${prefix}-notifications-prompt`}
      {...(root
        ? { headerless: true, header: <SetupHeader />, topColor: onboarding.color.navy }
        : null)}
    >
      <View style={[card.card, styles.card]}>
        <Heading ref={headingRef} testID={`${prefix}-notifications-heading`} level="heading" caps>
          {copy.title}
        </Heading>
        <Text tone="muted">{copy.body}</Text>
      </View>
      {failed ? (
        <AlertText message={ALERTS_PROMPT.failed} testID={`${prefix}-notifications-error`} />
      ) : null}
      <View style={styles.actions}>
        <Button
          label={copy.allow}
          onPress={() => void allow()}
          loading={busy}
          testID={`${prefix}-notifications-allow`}
        />
        <Button
          label={copy.notNow}
          variant="secondary"
          onPress={() => void later()}
          testID={`${prefix}-notifications-not-now`}
        />
      </View>
    </Screen>
  );
}
