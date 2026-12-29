"use client";

import type { Mode } from "@sm/theme";
import { type ReactNode, useState } from "react";
import { Icon } from "@/ui/icons";
import { ModeToggle } from "./ModeToggle";

const NAV = [{ href: "/", label: "Home", icon: "home" }] as const;

export function AppFrame({
  mode,
  children,
  signedIn,
}: {
  mode: Mode;
  children: ReactNode;
  signedIn: boolean;
}) {
  const [navOpen, setNavOpen] = useState(false);
  return (
    <div className="app-frame">
      <header className="topbar">
        {signedIn ? (
          <button
            type="button"
            className="menubtn"
            aria-label="Open menu"
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            onClick={() => setNavOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
        ) : null}
        <img className="logo" src="/logos/sideline360-lockup-on-dark.svg" alt="Sideline360" />
        {signedIn ? (
          <div className="right">
            <ModeToggle mode={mode} />
            <form action="/auth/sign-out" method="post">
              <button className="btn-ghost" type="submit">
                Sign out
              </button>
            </form>
          </div>
        ) : null}
      </header>
      {signedIn && navOpen ? (
        <div className="navdrawer" id="mobile-nav">
          <button
            type="button"
            className="navscrim"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          />
          <aside className="navpanel" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="navlbl">Menu</div>
            <nav className="nav">
              {NAV.map((item) => (
                <a key={item.href} className="ni on" href={item.href}>
                  <Icon name={item.icon} size={16} />
                  {item.label}
                </a>
              ))}
            </nav>
          </aside>
        </div>
      ) : null}
      <div className="app-body">
        {signedIn ? (
          <aside className="side desktop">
            <div className="navlbl">Menu</div>
            <nav className="nav" aria-label="Main">
              {NAV.map((item) => (
                <a key={item.href} className="ni on" href={item.href}>
                  <Icon name={item.icon} size={16} />
                  {item.label}
                </a>
              ))}
            </nav>
          </aside>
        ) : null}
        <div className="app-main">{children}</div>
      </div>
    </div>
  );
}
