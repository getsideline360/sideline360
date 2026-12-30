"use client";

import { type FormEvent, useRef, useState } from "react";
import { changeSignInEmail, resendSignInCode } from "@/lib/sign-in";
import { getBrowserAuth } from "@/lib/supabase/browser";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setMessage(null);
    try {
      await action();
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const auth = getBrowserAuth();
      if (!sent) {
        const { error } = await auth.signInWithOtp({
          email,
          options: { shouldCreateUser: true },
        });
        if (error) {
          setMessage("Could not send a code. Try again.");
          return;
        }
        setSent(true);
        return;
      }
      const { error } = await auth.verifyOtp({ email, token: code, type: "email" });
      if (error) {
        setMessage("That code did not work. Try again.");
        return;
      }
      window.location.assign("/");
    });
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="email">Email</label>
      <input
        className="input"
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        disabled={pending || sent}
        onChange={(e) => setEmail(e.target.value)}
      />
      {sent ? (
        <>
          <label htmlFor="code">Code</label>
          <input
            className="input"
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            disabled={pending}
            onChange={(e) => setCode(e.target.value)}
          />
        </>
      ) : null}
      {message ? <p role="alert">{message}</p> : null}
      <p>
        <button className="btn btn-blue" type="submit" disabled={pending}>
          {sent ? "Verify" : "Send code"}
        </button>
      </p>
      {sent ? (
        <p>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending}
            onClick={() => {
              void run(async () => {
                const { error } = await resendSignInCode(getBrowserAuth(), email);
                if (error) setMessage("Could not send a code. Try again.");
              });
            }}
          >
            Resend code
          </button>{" "}
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending}
            onClick={() => {
              const next = changeSignInEmail();
              setSent(next.sent);
              setCode(next.code);
              setMessage(next.message);
            }}
          >
            Use a different email
          </button>
        </p>
      ) : null}
    </form>
  );
}
