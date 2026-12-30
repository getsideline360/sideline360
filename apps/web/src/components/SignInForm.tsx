"use client";

import { type FormEvent, useRef, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setMessage(null);
    const supabase = createBrowserSupabase();
    try {
      if (!sent) {
        const { error } = await supabase.auth.signInWithOtp({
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
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
      if (error) {
        setMessage("That code did not work. Try again.");
        return;
      }
      window.location.assign("/");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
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
        disabled={pending}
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
    </form>
  );
}
