"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { changeSignInEmail, digitsOnly, isValidEmail, resendSignInCode } from "@/lib/sign-in";
import { cooldownLabel, cooldownRemainingMs, isCooldownActive } from "@/lib/sign-in-cooldown";
import { mapSendError, mapVerifyError, type SignInAuthError } from "@/lib/sign-in-errors";
import {
  browserLockStore,
  clearLock,
  isLockActive,
  lockRemainingMs,
  readLockStarted,
  writeLockStarted,
} from "@/lib/sign-in-lock";
import { getBrowserAuth } from "@/lib/supabase/browser";
import { Icon } from "@/ui/icons";
import { CodeDigits } from "./CodeDigits";
import { SignInBanner } from "./SignInBanner";

type CodeView =
  | "entry"
  | "verifying"
  | "wrong"
  | "expired"
  | "locked"
  | "unlocked"
  | "resending"
  | "resent"
  | "resend-error";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState<"send" | "verify" | "resend" | null>(null);
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [view, setView] = useState<CodeView>("entry");
  const [cooldownStarted, setCooldownStarted] = useState<number | null>(null);
  const [lockStarted, setLockStarted] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [wasLocked, setWasLocked] = useState(false);
  const inFlight = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const cooldownTick = isCooldownActive(cooldownStarted, now);
    const lockTick = view === "locked" && isLockActive(lockStarted, now);
    if (!cooldownTick && !lockTick) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [cooldownStarted, lockStarted, now, view]);

  useEffect(() => {
    if (view !== "locked" || lockStarted === null) return;
    if (isLockActive(lockStarted, now)) return;
    const store = browserLockStore();
    if (store) clearLock(email, store);
    setView("unlocked");
    setWasLocked(true);
  }, [email, lockStarted, now, view]);

  const cooldownOn = isCooldownActive(cooldownStarted, now);
  const remaining = cooldownStarted === null ? 0 : cooldownRemainingMs(cooldownStarted, now);
  const lockLeft = lockStarted === null ? 0 : lockRemainingMs(lockStarted, now);
  const sending = pending === "send";
  const verifying = pending === "verify" || view === "verifying";
  const resending = pending === "resend" || view === "resending";
  const locked = view === "locked";
  const expired = view === "expired";
  const unlocked = view === "unlocked";
  const digitsDisabled = locked || expired || unlocked;
  const complete = digitsOnly(code).length === 6;

  function storedLock(address: string): number | null {
    const store = browserLockStore();
    if (!store) return null;
    const started = readLockStarted(address, store);
    return isLockActive(started, Date.now()) ? started : null;
  }

  function beginLock() {
    const started = Date.now();
    const store = browserLockStore();
    if (store) writeLockStarted(email, started, store);
    setLockStarted(started);
    setNow(started);
    setSent(true);
    setView("locked");
    setWasLocked(true);
  }

  async function run(kind: "send" | "verify" | "resend", action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(kind);
    try {
      await action();
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  function startCooldown() {
    const started = Date.now();
    setCooldownStarted(started);
    setNow(started);
  }

  async function sendCode() {
    const existing = storedLock(email);
    if (existing !== null) {
      setLockStarted(existing);
      setNow(Date.now());
      setSent(true);
      setView("locked");
      setWasLocked(true);
      return;
    }
    const auth = getBrowserAuth();
    const { error } = await auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) {
      applySendFailure(error);
      return;
    }
    setSendError(false);
    setSent(true);
    setCode("");
    setView("entry");
    setWasLocked(false);
    startCooldown();
  }

  function applySendFailure(
    error: SignInAuthError | { message: string; code?: string; status?: number },
  ) {
    if (mapSendError(error) === "locked") {
      beginLock();
      return;
    }
    if (sent) {
      setView("resend-error");
      return;
    }
    setSendError(true);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!sent) {
      if (!isValidEmail(email)) {
        setEmailInvalid(true);
        return;
      }
      setEmailInvalid(false);
      await run("send", sendCode);
      return;
    }
    if (!complete || digitsDisabled || verifying || resending) return;
    await run("verify", async () => {
      setView("verifying");
      const auth = getBrowserAuth();
      const { error } = await auth.verifyOtp({ email, token: code, type: "email" });
      if (error) {
        const screen = mapVerifyError(error as SignInAuthError);
        if (screen === "locked") {
          beginLock();
          return;
        }
        setView(screen);
        return;
      }
      window.location.assign("/");
    });
  }

  async function onResend() {
    if (locked || cooldownOn || pending) return;
    await run("resend", async () => {
      setView("resending");
      const { error } = await resendSignInCode(getBrowserAuth(), email);
      if (error) {
        applySendFailure(error);
        return;
      }
      setCode("");
      setView(wasLocked || unlocked ? "entry" : "resent");
      setWasLocked(false);
      startCooldown();
    });
  }

  function onWrongEmail() {
    const next = changeSignInEmail();
    setSent(next.sent);
    setCode(next.code);
    setView("entry");
    setSendError(false);
    setEmailInvalid(false);
    queueMicrotask(() => emailRef.current?.focus());
  }

  if (!sent) {
    return (
      <form onSubmit={onSubmit} noValidate>
        <h1>Sign in to Sideline360</h1>
        <p className="signinsub">Enter your invited email address to receive a 6-digit code.</p>
        {sendError ? (
          <SignInBanner
            tone="danger"
            title="Code not sent"
            detail="We couldn't send the code. Try again."
          />
        ) : null}
        <label htmlFor="email">Email</label>
        <input
          ref={emailRef}
          className={`input${emailInvalid ? " invalid" : ""}`}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          readOnly={sending}
          aria-invalid={emailInvalid || undefined}
          aria-describedby={emailInvalid ? "email-error" : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            if (emailInvalid) setEmailInvalid(false);
          }}
        />
        {emailInvalid ? (
          <p className="signinlineerror" id="email-error" role="alert">
            <Icon name="info" size={14} />
            Enter a valid email address, like name@example.com
          </p>
        ) : null}
        <button
          className={`btn btn-blue signinprimary${sending ? " busy" : ""}`}
          type="submit"
          disabled={sending}
          aria-busy={sending}
        >
          {sending ? (
            <>
              <span className="signinspin" aria-hidden="true" />
              Sending code…
            </>
          ) : (
            "Send code"
          )}
        </button>
        <p className="signinfoot">Admins are added by invite. Ask your club's admin for access.</p>
        {sending ? (
          <p className="sr-only" role="status">
            Sending code
          </p>
        ) : null}
      </form>
    );
  }

  const helper = expired
    ? "The expired code can no longer be used"
    : locked
      ? "Code entry is temporarily locked"
      : unlocked
        ? "The previous code can no longer be used"
        : view === "resend-error"
          ? "If your previous code is still valid, you can continue entering it"
          : verifying || resending
            ? "Type or paste all 6 digits"
            : complete
              ? "6 digits entered. Select Verify to continue."
              : "Type or paste all 6 digits";

  const primaryLabel =
    expired || unlocked ? "Send a new code" : verifying ? "Verifying…" : "Verify";
  const primaryDisabled =
    expired || unlocked ? Boolean(pending) : !complete || verifying || locked || resending;

  return (
    <form
      onSubmit={
        expired || unlocked
          ? (event) => {
              event.preventDefault();
              void onResend();
            }
          : onSubmit
      }
    >
      <h1>Check your email</h1>
      <p className="signinsub">
        Enter the 6-digit code for <strong>{email}</strong>
        <br />
        Check your spam folder if you don't see it.
      </p>
      {view === "wrong" ? (
        <SignInBanner
          tone="danger"
          title="Wrong code"
          detail="Check the latest email and enter the code again."
        />
      ) : null}
      {expired ? <SignInBanner tone="warning" title="This code expired. Send a new one." /> : null}
      {locked ? (
        <SignInBanner
          tone="danger"
          icon="lock"
          title="Too many incorrect codes"
          detail="Try again in 10 min. Then send a new code."
        />
      ) : null}
      {unlocked ? (
        <SignInBanner tone="success" title="The lock has ended. Send a new code to sign in." />
      ) : null}
      {view === "resend-error" ? (
        <SignInBanner
          tone="danger"
          title="New code not sent"
          detail="We couldn't send the code. Try again."
        />
      ) : null}
      {view === "resent" ? (
        <SignInBanner tone="success" title="New code sent. Use the latest email." />
      ) : null}
      <CodeDigits
        value={code}
        disabled={digitsDisabled}
        readOnly={verifying || resending}
        invalid={view === "wrong"}
        autoFocus={!digitsDisabled && !verifying && !resending}
        onChange={(next) => {
          setCode(next);
          if (view === "wrong" || view === "resent" || view === "resend-error") setView("entry");
        }}
      />
      <p className="signinhint">{helper}</p>
      <button
        className={`btn btn-blue signinprimary${verifying || (resending && (expired || unlocked)) ? " busy" : ""}`}
        type="submit"
        disabled={primaryDisabled}
        aria-busy={verifying || resending}
      >
        {verifying || (resending && (expired || unlocked)) ? (
          <>
            <span className="signinspin" aria-hidden="true" />
            {expired || unlocked ? "Sending new code…" : "Verifying…"}
          </>
        ) : (
          primaryLabel
        )}
      </button>
      <div className="signinactions">
        <button
          className="signinlink"
          type="button"
          disabled={verifying || sending || resending}
          onClick={onWrongEmail}
        >
          ‹ Wrong email?
        </button>
        {expired || unlocked ? null : resending ? (
          <span className="signincooldown">
            <span className="signinspin" aria-hidden="true" />
            Sending new code…
          </span>
        ) : verifying ? (
          <span className="signincooldown">Send a new code</span>
        ) : locked ? (
          <span className="signincooldown">
            <Icon name="clock" size={14} />
            {`Send a new code in ${cooldownLabel(lockLeft)}`}
          </span>
        ) : cooldownOn ? (
          <span className="signincooldown">
            <Icon name="clock" size={14} />
            {`Send a new code in ${cooldownLabel(remaining)}`}
          </span>
        ) : (
          <button
            className="signinlink"
            type="button"
            disabled={Boolean(pending)}
            onClick={() => void onResend()}
          >
            Send a new code
          </button>
        )}
      </div>
      {verifying ? (
        <p className="sr-only" role="status">
          Verifying
        </p>
      ) : null}
    </form>
  );
}
