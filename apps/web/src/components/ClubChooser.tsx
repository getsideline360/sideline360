"use client";

import type { OrgSummary } from "@sm/contracts";
import type { Mode } from "@sm/theme";
import { Icon } from "@/ui/icons";
import { SignInBanner } from "./SignInBanner";
import { SignInLayout } from "./SignInLayout";
import { SignOutButton } from "./SignOutButton";

export type ClubChooserStatus = "loading" | "ready" | "error" | "opening" | "open-error";

export function clubCrest(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export function ClubChooser({
  mode,
  onMode,
  orgs,
  email,
  status,
  openingOrgId,
  openErrorName,
  lastUsedOrgId,
  onOpen,
  onRetry,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  orgs: OrgSummary[];
  email: string;
  status: ClubChooserStatus;
  openingOrgId?: string | null;
  openErrorName?: string | null;
  lastUsedOrgId?: string | null;
  onOpen: (org: OrgSummary) => void;
  onRetry: () => void;
}) {
  return (
    <SignInLayout mode={mode} onMode={onMode}>
      <h1>Choose a club</h1>
      <p className="signinsub">
        {email ? (
          <>
            Signed in as <strong>{email}</strong>
            <br />
          </>
        ) : null}
        Select the club you want to manage.
      </p>
      {status === "error" ? (
        <>
          <SignInBanner
            tone="danger"
            title="Clubs not loaded"
            detail="Your clubs could not be loaded. Try again."
          />
          <button className="btn btn-blue signinprimary" type="button" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : null}
      {status === "loading" ? (
        <div role="status" aria-live="polite">
          <p className="signinhint chooserloading">Loading your clubs…</p>
          <ul className="chooserskeleton">
            <li>
              <span className="skelcrest" />
              <span className="skeltext">
                <span className="skelbar name" />
                <span className="skelbar role" />
              </span>
            </li>
            <li>
              <span className="skelcrest" />
              <span className="skeltext">
                <span className="skelbar name" />
                <span className="skelbar role" />
              </span>
            </li>
            <li>
              <span className="skelcrest" />
              <span className="skeltext">
                <span className="skelbar name" />
                <span className="skelbar role" />
              </span>
            </li>
          </ul>
        </div>
      ) : null}
      {status === "open-error" && openErrorName ? (
        <SignInBanner
          tone="danger"
          title={`We couldn't open ${openErrorName}. Select a club to try again.`}
        />
      ) : null}
      {status === "ready" || status === "opening" || status === "open-error" ? (
        <ul className="chooserlist">
          {orgs.map((org) => {
            const opening = status === "opening" && openingOrgId === org.id;
            const blocked = status === "opening" && openingOrgId !== org.id;
            return (
              <li key={org.id}>
                <button
                  type="button"
                  className={`chooseritem${opening ? " opening" : ""}${blocked ? " blocked" : ""}`}
                  disabled={blocked}
                  onClick={() => onOpen(org)}
                >
                  <span className="choosercrest" aria-hidden="true">
                    {clubCrest(org.name)}
                  </span>
                  <span className="choosertext">
                    <span className="choosename">{org.name}</span>
                    <span className="chooserrole">{opening ? "Opening portal…" : "Org Admin"}</span>
                  </span>
                  {lastUsedOrgId === org.id ? <span className="chooserlast">Last used</span> : null}
                  {opening ? (
                    <span className="signinspin" aria-hidden="true" />
                  ) : (
                    <Icon name="chevron" size={18} />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="chooserfoot">
        <span>Not your account?</span>
        <SignOutButton className="signinlink signinlinktext" />
      </p>
    </SignInLayout>
  );
}
