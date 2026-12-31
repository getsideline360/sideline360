import { onboarding } from "@sm/theme";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { useInitialFocus } from "@/a11y/focus";
import { type Provider, providersAvailable, signInWithProvider } from "@/auth/providers";
import { requestCode, routeAfterSignIn } from "@/auth/sign-in";
import { clearAccountDraft } from "@/onboarding/accountDraft";
import { clearAlertsChoice } from "@/onboarding/alertsChoice";
import { clearProviderName } from "@/onboarding/prefill";
import { clearTermsAccepted } from "@/onboarding/termsAccepted";
import { Banner, Button, Heading, OnboardingThemeProvider, Screen, Text, TextField } from "@/ui";
import {
  AppleMark,
  BrandEmblem,
  GoogleMark,
  LegalLinks,
  LegalSheet,
  OnboardingFonts,
} from "@/ui/Onboarding";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMITED = "Too many codes requested. Wait a few minutes, then try again.";

/** Sign in (email): a 6-digit code or a magic link, no password (FR-001). Focus: the email field. */
export default function SignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const providers = providersAvailable();
  /** 059: the provider whose sheet is open; a second tap does nothing. */
  const signingIn = useRef(false);
  const [provider, setProvider] = useState<Provider | null>(null);
  const emailRef = useRef(null);
  useInitialFocus(emailRef, { keyboard: true });
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** What found no connection, so Retry does that again. */
  const [offline, setOffline] = useState<Provider | "email" | null>(null);
  const [busy, setBusy] = useState(false);
  const [legal, setLegal] = useState<"terms" | "privacy" | null>(null);

  // 055: signing in from here is not create account: anything typed there earlier is dropped.
  const dropCreateAccountDrafts = () => {
    clearAccountDraft();
    clearAlertsChoice();
    clearTermsAccepted();
  };

  const signInWith = async (chosen: Provider) => {
    if (signingIn.current || busy) return;
    signingIn.current = true;
    setOffline(null);
    setError(null);
    setNotice(null);
    setProvider(chosen);
    const result = await signInWithProvider(chosen);
    if (result.ok) {
      // Only now: a cancelled or failed sheet leaves create account as it was. Apple's name, just kept, stays.
      dropCreateAccountDrafts();
      router.replace(await routeAfterSignIn(queryClient));
    } else if (result.reason === "network") {
      setOffline(chosen);
    } else if (result.reason === "rate_limited") {
      setError(RATE_LIMITED);
    } else if (result.reason === "unverified_email") {
      setNotice("That account's email isn't verified. Sign in with your email instead.");
    } else if (result.reason !== "cancelled") {
      setNotice("That didn't work. Try again, or sign in with your email.");
    }
    signingIn.current = false;
    setProvider(null);
  };

  const submit = async () => {
    if (signingIn.current) return;
    const address = email.trim();
    setOffline(null);
    setNotice(null);
    if (!EMAIL.test(address)) {
      setError("Enter your email address, like name@example.com.");
      return;
    }
    setError(null);
    setBusy(true);
    dropCreateAccountDrafts();
    clearProviderName();
    const failure = await requestCode(address);
    setBusy(false);
    if (failure === null) {
      router.push({ pathname: "/(auth)/code", params: { email: address } });
    } else if (failure === "network") {
      setOffline("email");
    } else if (failure === "rate_limited") {
      setError(RATE_LIMITED);
    } else {
      setError("We couldn't send a code. Check the address and try again.");
    }
  };

  return (
    <OnboardingThemeProvider>
      <OnboardingFonts>
        <Screen scroll keyboardPersistTaps headerless>
          <View style={{ alignItems: "center", gap: 0 }}>
            <View style={{ marginBottom: onboarding.space.lg }}>
              <BrandEmblem />
            </View>
            <Text variant="caption" tone="accent" align="center">
              WELCOME TO
            </Text>
            <Heading level="display" align="center">
              SIDELINE360
            </Heading>
            <Text variant="body" tone="muted" align="center">
              One family account for every season, team, and sport.
            </Text>
          </View>
          <TextField
            ref={emailRef}
            testID="sign-in-email"
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            textContentType="emailAddress"
            returnKeyType="done"
          />
          {error ? (
            <Text
              testID="sign-in-error"
              variant="caption"
              tone="danger"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
          {notice ? (
            <Text
              testID="sign-in-notice"
              variant="caption"
              tone="muted"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {notice}
            </Text>
          ) : null}
          {offline ? (
            <Banner
              kind="offline"
              message="You're offline. Check your connection."
              onRetry={() => void (offline === "email" ? submit() : signInWith(offline))}
            />
          ) : null}
          <Button
            label="Sign In"
            onPress={() => void submit()}
            loading={busy}
            disabled={provider !== null}
            testID="sign-in-submit"
          />
          {providers.length > 0 ? (
            <Text variant="caption" tone="muted" align="center">
              or
            </Text>
          ) : null}
          {providers.includes("apple") ? (
            <Button
              label="Continue with Apple"
              variant="apple"
              leading={<AppleMark />}
              loading={provider === "apple"}
              disabled={busy || (provider !== null && provider !== "apple")}
              testID="sign-in-apple"
              onPress={() => void signInWith("apple")}
            />
          ) : null}
          {providers.includes("google") ? (
            <Button
              label="Sign in with Google"
              variant="google"
              leading={<GoogleMark />}
              loading={provider === "google"}
              disabled={busy || (provider !== null && provider !== "google")}
              testID="sign-in-google"
              onPress={() => void signInWith("google")}
            />
          ) : null}
          <Button
            label="New here? Create Family Account"
            variant="secondary"
            testID="sign-in-create"
            onPress={() => router.push("/(auth)/create-account")}
          />
          <LegalLinks
            prefix="By continuing you agree to the Sideline360 "
            suffix="."
            onOpen={setLegal}
          />
          <LegalSheet doc={legal} onClose={() => setLegal(null)} />
        </Screen>
      </OnboardingFonts>
    </OnboardingThemeProvider>
  );
}
