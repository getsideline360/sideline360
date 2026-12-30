"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { trapTab } from "./focus";

/** Modal ported from portal SetupModal, with focus trap, return focus and dialog labels. */
export function Modal({
  open,
  title,
  kicker,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  kicker?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    returnRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (panelRef.current) trapTab(panelRef.current, event);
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
    <div className="cqbuilder" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="cqscrim" aria-label={`Close ${title}`} onClick={onClose} />
      <div className="cqpanel" ref={panelRef} tabIndex={-1}>
        <div className="cqhead">
          <div>
            {kicker ? <div className="k">{kicker}</div> : null}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button type="button" className="cqx" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
        {footer}
      </div>
    </div>,
    document.body,
  );
}
