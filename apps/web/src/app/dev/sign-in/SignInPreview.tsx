"use client";

import type { OrgSummary } from "@sm/contracts";
import type { Mode } from "@sm/theme";
import { useState } from "react";
import { ClubChooser } from "@/components/ClubChooser";
import { CodeDigits } from "@/components/CodeDigits";
import { SignInAlertIcon } from "@/components/SignInAlertIcon";
import { SignInBanner } from "@/components/SignInBanner";
import { SignInLayout } from "@/components/SignInLayout";
import { Icon } from "@/ui/icons";

const DEMO_EMAIL = "admin@oakridgeyouth.org";

const DEMO_ORGS: OrgSummary[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Oakridge Youth",
    league: null,
    permissions: ["staff.manage"],
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Oakridge Youth Cheer",
    league: null,
    permissions: ["staff.manage"],
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Riverbend Flag",
    league: null,
    permissions: ["staff.manage"],
  },
];

export function SignInPreview({ initialMode, state }: { initialMode: Mode; state: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);

  if (state.startsWith("chooser")) {
    const status =
      state === "chooser-loading"
        ? "loading"
        : state === "chooser-error"
          ? "error"
          : state === "chooser-opening"
            ? "opening"
            : state === "chooser-open-error"
              ? "open-error"
              : "ready";
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={DEMO_ORGS}
        email={DEMO_EMAIL}
        status={status}
        openingOrgId={DEMO_ORGS[0]?.id ?? null}
        openErrorName="Oakridge Youth"
        lastUsedOrgId={DEMO_ORGS[0]?.id ?? null}
        onOpen={() => undefined}
        onRetry={() => undefined}
      />
    );
  }

  return (
    <SignInLayout mode={mode} onMode={setMode}>
      <PreviewCard state={state} />
    </SignInLayout>
  );
}

function PreviewCard({ state }: { state: string }) {
  if (
    state === "email" ||
    state === "email-focus" ||
    state === "email-invalid" ||
    state === "email-sending" ||
    state === "email-send-error"
  ) {
    const invalid = state === "email-invalid";
    const sending = state === "email-sending";
    return (
      <form>
        <h1>Sign in to Sideline360</h1>
        <p className="signinsub">Enter your invited email address to receive a 6-digit code.</p>
        {state === "email-send-error" ? (
          <SignInBanner
            tone="danger"
            title="Code not sent"
            detail="We couldn't send the code. Try again."
          />
        ) : null}
        <label htmlFor="email">Email</label>
        <input
          className={`input${invalid ? " invalid" : ""}`}
          id="email"
          defaultValue={state === "email" ? "" : invalid ? "admin@oakridgeyouth" : DEMO_EMAIL}
          readOnly={sending}
          ref={(node) => {
            if (state === "email-focus") node?.focus();
          }}
          aria-invalid={invalid || undefined}
        />
        {invalid ? (
          <p className="signinlineerror" role="alert">
            <SignInAlertIcon size={22} />
            Enter a valid email address, like name@example.com
          </p>
        ) : null}
        <button
          className={`btn btn-blue signinprimary${sending ? " busy" : ""}`}
          type="button"
          disabled={sending}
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
      </form>
    );
  }

  const code =
    state === "code-partial"
      ? "482"
      : state === "code-resend-error"
        ? "482"
        : state === "code-pasted" ||
            state === "code-verifying" ||
            state === "code-wrong" ||
            state === "code-expired"
          ? "482916"
          : state === "code-wrong"
            ? "482961"
            : "";
  const wrongCode = state === "code-wrong" ? "482961" : code;
  const disabled = [
    "code-expired",
    "code-locked",
    "code-locked-send-limit",
    "code-unlocked",
  ].includes(state);
  const verifying = state === "code-verifying";
  const resending = state === "code-resending";

  return (
    <form>
      <h1>Check your email</h1>
      <p className="signinsub">
        Enter the 6-digit code for <strong>{DEMO_EMAIL}</strong>
        <br />
        Check your spam folder if you don't see it.
      </p>
      {state === "code-wrong" ? (
        <SignInBanner
          tone="danger"
          title="Wrong code"
          detail="Check the latest email and enter the code again."
        />
      ) : null}
      {state === "code-expired" ? (
        <SignInBanner tone="warning" title="This code expired. Send a new one." />
      ) : null}
      {state === "code-locked" || state === "code-locked-send-limit" ? (
        <SignInBanner
          tone="danger"
          icon="lock"
          title="Too many tries. Try again later or send a new code."
        />
      ) : null}
      {state === "code-locked-send-limit" ? (
        <SignInBanner
          tone="danger"
          title="Too many codes sent"
          detail="Wait a minute, then try again. 1:00 remaining."
        />
      ) : null}
      {state === "code-unlocked" ? (
        <SignInBanner tone="success" title="The lock has ended. Send a new code to sign in." />
      ) : null}
      {state === "code-resend-error" ? (
        <SignInBanner
          tone="danger"
          title="New code not sent"
          detail="We couldn't send the code. Try again."
        />
      ) : null}
      {state === "code-resent" ? (
        <SignInBanner tone="success" title="New code sent. Use the latest email." />
      ) : null}
      <CodeDigits
        value={state === "code-wrong" ? wrongCode : code}
        disabled={disabled}
        readOnly={verifying || resending}
        invalid={state === "code-wrong"}
        autoFocus={
          state === "code-partial" ||
          state === "code-pasted" ||
          state === "code-wrong" ||
          state === "code-resent"
        }
        autoFocusIndex={state === "code-pasted" ? 5 : state === "code-partial" ? 3 : 0}
        onChange={() => undefined}
      />
      <p className="signinhint">
        {state === "code-expired"
          ? "The expired code can no longer be used"
          : state === "code-locked" || state === "code-locked-send-limit"
            ? "Code entry is temporarily locked"
            : state === "code-unlocked"
              ? "The previous code can no longer be used"
              : state === "code-pasted"
                ? "6 digits entered. Select Verify to continue."
                : state === "code-resend-error"
                  ? "If your previous code is still valid, you can continue entering it"
                  : "Type or paste all 6 digits"}
      </p>
      <button
        className={`btn btn-blue signinprimary${state === "code-verifying" ? " busy" : ""}`}
        type="button"
        disabled={
          state !== "code-pasted" &&
          state !== "code-wrong" &&
          state !== "code-expired" &&
          state !== "code-unlocked"
        }
      >
        {state === "code-verifying" ? (
          <>
            <span className="signinspin" aria-hidden="true" />
            Verifying…
          </>
        ) : state === "code-expired" || state === "code-unlocked" ? (
          "Send a new code"
        ) : (
          "Verify"
        )}
      </button>
      <div className="signinactions">
        <button className="signinlink" type="button" disabled={verifying || resending}>
          <span className="signinchevron" aria-hidden="true">
            ‹
          </span>
          <span className="signinlinktext">Wrong email?</span>
        </button>
        {state === "code-expired" || state === "code-unlocked" ? null : state ===
            "code-available" ||
          state === "code-partial" ||
          state === "code-pasted" ||
          state === "code-wrong" ||
          state === "code-resend-error" ? (
          <button className="signinlink" type="button">
            <span className="signinlinktext">Send a new code</span>
          </button>
        ) : state === "code-resending" ? (
          <span className="signincooldown">
            <span className="signinspin" aria-hidden="true" />
            Sending new code…
          </span>
        ) : verifying ? (
          <span className="signincooldown">Send a new code</span>
        ) : state === "code-locked" || state === "code-locked-send-limit" ? (
          <button className="signinlink" type="button">
            <span className="signinlinktext">Send a new code</span>
          </button>
        ) : (
          <span className="signincooldown">
            <Icon name="clock" size={14} />
            Send a new code in 1:00
          </span>
        )}
      </div>
    </form>
  );
}
