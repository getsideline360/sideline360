"use client";

import type { Mode } from "@sm/theme";
import { type ReactNode, useEffect } from "react";
import { SignInAppearance } from "./SignInAppearance";

export function SignInLayout({
  mode,
  onMode,
  children,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", mode);
  }, [mode]);

  return (
    <div className="signinlayout">
      <aside className="signinbrand">
        <img className="logo" src="/logos/sideline360-lockup-on-dark.svg" alt="Sideline360" />
        <div className="signinbrandcopy">
          <p className="signinbrandtitle">Club admin portal</p>
          <p className="signinbrandsub">
            Manage registrations, teams, and schedules for your club.
          </p>
        </div>
      </aside>
      <div className="signinmain">
        <SignInAppearance mode={mode} onMode={onMode} />
        <div className="signincard">{children}</div>
      </div>
    </div>
  );
}
