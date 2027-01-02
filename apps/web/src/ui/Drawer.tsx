"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { trapTab } from "./focus";
import { Icon } from "./icons";

/** Right-side drawer ported from portal PortalSlideOutDrawer, with focus trap and return focus. */
export function Drawer({
  open,
  kicker,
  title,
  sub,
  onClose,
  footer,
  closeLabel = "Close",
  className,
  children,
}: {
  open: boolean;
  kicker: string;
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    returnRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    panel?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (panel) trapTab(panel, event);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      returnRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <>
      <button type="button" className="psd-scrim" aria-label="Close panel" onClick={onClose} />
      <aside
        ref={panelRef}
        className={`dock psd${className ? ` ${className}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="psd-head dkh">
          <div className="psd-eye k">{kicker}</div>
          <div className="psd-title-row">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="psd-x xb" aria-label="Close" onClick={onClose}>
              <Icon name="x" size={16} />
            </button>
          </div>
          {sub ? <div className="psd-meta gsub">{sub}</div> : null}
        </header>
        <div className="dkb psd-body">{children}</div>
        <footer className="psd-foot dfoot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {closeLabel}
          </button>
          {footer}
        </footer>
      </aside>
    </>,
    document.body,
  );
}
