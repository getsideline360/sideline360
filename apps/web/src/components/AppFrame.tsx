"use client";

import type { Mode } from "@sm/theme";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { trapTab } from "@/ui/focus";
import { Icon } from "@/ui/icons";
import { ModeToggle } from "./ModeToggle";
import { SignOutButton } from "./SignOutButton";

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
  const panelRef = useRef<HTMLElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const closeNav = useCallback(() => setNavOpen(false), []);

  useEffect(() => {
    if (!navOpen) return;
    returnRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    panel?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNav();
      if (panel) trapTab(panel, event);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      returnRef.current?.focus();
    };
  }, [navOpen, closeNav]);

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
            <SignOutButton />
          </div>
        ) : null}
      </header>
      {signedIn && navOpen ? (
        <div className="navdrawer" id="mobile-nav">
          <button type="button" className="navscrim" aria-label="Close menu" onClick={closeNav} />
          <aside
            ref={panelRef}
            className="navpanel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
          >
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
