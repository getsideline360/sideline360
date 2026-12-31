import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useScrollToTop } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { type ScrollView, View } from "react-native";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { ADULT_KEYS, setAdultSecure } from "@/auth/secure-storage";
import { currentAdultId, signOut } from "@/auth/session";
import { ACCOUNT } from "@/features/coach/wording";
import { failureBanner } from "@/features/common/errors";
import { FamilyRow, IconTile } from "@/features/family/FamilyRow";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { START } from "@/features/start/wording";
import {
  biometricsAvailable,
  isBiometricEnabled,
  promptBiometrics,
  setBiometricEnabled,
} from "@/lock/biometrics";
import { useLockControls } from "@/lock/controls";
import {
  disablePush,
  enablePush,
  getAdminNoticesConsent,
  getStaffNoticesConsent,
  isPushAvailable,
  recordAdminNoticesConsent,
  recordStaffNoticesConsent,
  STAFF_CONSENT_VERSIONS,
  unregisterAllPhones,
  unregisterThisPhone,
} from "@/push/registration";
import { usePhoneNotifications } from "@/push/usePhoneNotifications";
import {
  Avatar,
  Banner,
  Button,
  Heading,
  HomeThemeProvider,
  makeStyles,
  Screen,
  SwitchRow,
  Text,
} from "@/ui";

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.xs },
  switch: { paddingHorizontal: t.space.md, paddingVertical: t.space.xs },
}));

type Message = { kind: "offline" | "error"; message: string; retry?: () => void };

/**
 * Account, opened over Home from its avatar (015; was the Account tab; FR-003, FR-005, FR-012, FR-034): who is signed in, Edit my profile, the biometric unlock
 * switch, "Notifications on this phone", Sign out, and Sign out everywhere (no confirm: it is easy to undo
 * by signing in again). The two switches show this phone's stored state (SecureStore `biometricEnabled`,
 * `pushEnabled`) and only change after the action behind them succeeded.
 */
export default function Account() {
  return (
    <HomeThemeProvider>
      <Page />
    </HomeThemeProvider>
  );
}

function Page() {
  const styles = useStyles();
  const card = useHomeCardStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const lock = useLockControls();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);

  const me = useQuery({ queryKey: queryKeys.me, queryFn: api.me });
  const [biometricOn, setBiometricOn] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(true);
  const { on: pushOn, set: setPushOn } = usePhoneNotifications();
  const [adminNoticesOn, setAdminNoticesOn] = useState(false);
  const [staffNoticesOn, setStaffNoticesOn] = useState(false);
  // Admin updates go only to admin roles (007 FR-009): `receivesUpdates`, not the org count (a registrar has one too).
  const isAdmin = me.data?.admin.receivesUpdates === true;
  const isStaff = (me.data?.teams.memberOrgCount ?? 0) > 0;
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const pushAvailable = isPushAvailable();

  useEffect(() => {
    let alive = true;
    void Promise.all([isBiometricEnabled(), biometricsAvailable()]).then(([enabled, available]) => {
      if (!alive) return;
      setBiometricOn(enabled);
      setBiometricAvailable(available);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Admin notices consent (FR-020): this phone's latest choice, read only for an admin.
  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    void getAdminNoticesConsent().then((on) => {
      if (alive) setAdminNoticesOn(on);
    });
    return () => {
      alive = false;
    };
  }, [isAdmin]);

  // Staff notices consent (FR-025): this phone's latest choice, read only for someone on staff in an org.
  useEffect(() => {
    if (!isStaff) return;
    let alive = true;
    void getStaffNoticesConsent().then((on) => {
      if (alive) setStaffNoticesOn(on);
    });
    return () => {
      alive = false;
    };
  }, [isStaff]);

  const toggleStaffNotices = async (next: boolean) => {
    setMessage(null);
    setBusy(true);
    try {
      const nowOn = await recordStaffNoticesConsent(next);
      // 011 R14: a choice made here answers the current (schedule) wording, so the Teams tab doesn't ask again.
      const adult = await currentAdultId();
      if (adult && (nowOn || !next)) {
        await setAdultSecure(
          ADULT_KEYS.staffPushPromptVersion,
          adult,
          STAFF_CONSENT_VERSIONS.teams,
        );
      }
      if (next && !nowOn) {
        setMessage({
          kind: "error",
          message:
            "Notifications are off for this app in your phone's Settings. Turn them on there, then try again.",
        });
      } else setStaffNoticesOn(next);
    } catch (error) {
      const banner = failureBanner(error);
      setMessage({
        ...banner,
        message: banner.kind === "offline" ? banner.message : "We couldn't change that. Try again.",
        retry: () => void toggleStaffNotices(next),
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleAdminNotices = async (next: boolean) => {
    setMessage(null);
    setBusy(true);
    try {
      // The helper resolves whether admin notices are now ON: `false` after a turn-off is the expected answer,
      // and only a turn-on that comes back `false` means the phone's Settings have notifications off.
      const nowOn = await recordAdminNoticesConsent(next);
      if (next && !nowOn) {
        setMessage({
          kind: "error",
          message:
            "Notifications are off for this app in your phone's Settings. Turn them on there, then try again.",
        });
      } else setAdminNoticesOn(next);
    } catch (error) {
      const banner = failureBanner(error);
      setMessage({
        ...banner,
        message: banner.kind === "offline" ? banner.message : "We couldn't change that. Try again.",
        retry: () => void toggleAdminNotices(next),
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleBiometric = async (next: boolean) => {
    setMessage(null);
    if (next) {
      const result = await promptBiometrics();
      if (!result.success) {
        setMessage({ kind: "error", message: "Unlock wasn't turned on. Try again." });
        return;
      }
      await setBiometricEnabled(true);
      lock.enabled();
      setBiometricOn(true);
    } else {
      await setBiometricEnabled(false);
      lock.disabled();
      setBiometricOn(false);
    }
  };

  const togglePush = async (next: boolean) => {
    setMessage(null);
    setBusy(true);
    try {
      if (next) {
        const result = await enablePush();
        if (result.ok) setPushOn(true);
        else if (result.reason === "denied") {
          setMessage({
            kind: "error",
            message:
              "Notifications are off for this app in your phone's Settings. Turn them on there, then try again.",
          });
        } else {
          setMessage({ kind: "error", message: "We couldn't turn notifications on. Try again." });
        }
      } else {
        await disablePush();
        setPushOn(false);
      }
    } catch (error) {
      const banner = failureBanner(error);
      setMessage({
        ...banner,
        message: banner.kind === "offline" ? banner.message : "We couldn't change that. Try again.",
        retry: () => void togglePush(next),
      });
    } finally {
      setBusy(false);
    }
  };

  const leave = async (scope: "local" | "global") => {
    setMessage(null);
    setBusy(true);
    try {
      await signOut(scope, scope === "local" ? unregisterThisPhone : unregisterAllPhones);
    } catch (error) {
      setBusy(false);
      const banner = failureBanner(error);
      setMessage({
        kind: banner.kind,
        message:
          banner.kind === "offline"
            ? "You're offline, so we couldn't sign you out everywhere. Check your connection and try again."
            : "We couldn't sign you out everywhere. Try again.",
        retry: () => void leave(scope),
      });
      return;
    }
    // Nothing is set after this: the cache is wiped and the tabs are torn down.
    queryClient.clear();
    router.replace("/(auth)/sign-in");
  };

  const profile = me.data?.profile ?? null;
  const name = profile ? `${profile.firstName} ${profile.lastName}` : "";
  const initials = profile
    ? `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase()
    : "";

  return (
    <Screen scroll scrollRef={scrollRef}>
      <Heading caps>Account</Heading>
      {me.isError ? (
        <Banner
          kind={failureBanner(me.error).kind}
          message={failureBanner(me.error).message}
          onRetry={() => void me.refetch()}
        />
      ) : null}
      <View style={card.card}>
        {profile ? (
          <FamilyRow lead={<Avatar initials={initials} label={name} />}>
            <Text testID="account-name" strong>
              {name}
            </Text>
            <Text variant="caption" tone="muted">
              {me.data?.email ?? ""}
            </Text>
          </FamilyRow>
        ) : null}
        <View style={profile ? card.divider : null}>
          <FamilyRow
            lead={<IconTile name="manage" />}
            label="Edit my profile, Name and phone number"
            onPress={() => router.push("/(tabs)/home/account/edit")}
            testID="account-edit-profile"
          >
            <Text variant="label">Edit my profile</Text>
            <Text variant="caption" tone="muted">
              Name and phone number
            </Text>
          </FamilyRow>
        </View>
      </View>
      <View style={card.card}>
        <FamilyRow
          lead={<IconTile name="add" />}
          label={START.title}
          onPress={() => router.push("/(tabs)/home/account/start")}
          testID="account-start"
        >
          <Text variant="label">{START.title}</Text>
        </FamilyRow>
      </View>
      <View style={styles.section}>
        <Heading level="heading" caps>
          On this phone
        </Heading>
        <View style={card.card}>
          <View style={styles.switch}>
            <SwitchRow
              strong
              testID="account-biometric"
              label="Unlock with Face ID or fingerprint"
              description={
                biometricAvailable
                  ? "Ask for it when the app opens or has been in the background for more than 5 minutes."
                  : "Set up Face ID or a fingerprint in your phone's Settings to use this."
              }
              value={biometricOn}
              disabled={!biometricAvailable && !biometricOn}
              onValueChange={(next) => void toggleBiometric(next)}
            />
          </View>
          <View style={[styles.switch, card.divider]}>
            <SwitchRow
              strong
              testID="account-notifications"
              label="Notifications on this phone"
              description={
                pushAvailable
                  ? "Updates about your children, and when there's a new message in their team's chat. They never include names or dates of birth."
                  : "Not available in this build."
              }
              value={pushOn === true}
              disabled={busy || !pushAvailable}
              onValueChange={(next) => void togglePush(next)}
            />
          </View>
          {isAdmin ? (
            <View style={[styles.switch, card.divider]}>
              <SwitchRow
                strong
                testID="account-admin-notifications-switch"
                label="Admin notifications on this phone"
                description={
                  pushAvailable
                    ? "Alerts about admins joining or leaving and sign-in changes in your organization, and when there's a new message in a team chat you've posted in. They never include names."
                    : "Not available in this build."
                }
                value={adminNoticesOn}
                disabled={busy || !pushAvailable}
                onValueChange={(next) => void toggleAdminNotices(next)}
              />
            </View>
          ) : null}
          {isStaff ? (
            <View style={[styles.switch, card.divider]}>
              <SwitchRow
                strong
                testID="account-staff-notifications-switch"
                label={ACCOUNT.staffNotices}
                description={
                  pushAvailable ? ACCOUNT.staffNoticesHint : "Not available in this build."
                }
                value={staffNoticesOn}
                disabled={busy || !pushAvailable}
                onValueChange={(next) => void toggleStaffNotices(next)}
              />
            </View>
          ) : null}
        </View>
      </View>
      {message ? (
        <Banner
          kind={message.kind}
          message={message.message}
          {...(message.retry ? { onRetry: message.retry } : null)}
        />
      ) : null}
      <Button
        label="Sign out"
        variant="secondary"
        onPress={() => void leave("local")}
        disabled={busy}
        testID="account-sign-out"
      />
      <Button
        label="Sign out everywhere"
        variant="dangerOutline"
        onPress={() => void leave("global")}
        disabled={busy}
        accessibilityHint="Ends your sign-in on every phone, including this one."
        testID="account-sign-out-everywhere"
      />
    </Screen>
  );
}
