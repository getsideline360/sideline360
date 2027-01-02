"use client";

import type { ReactNode } from "react";
import { Icon } from "@/ui/icons";

export function FinanceState({
  icon,
  title,
  detail,
  action,
}: {
  icon: "search" | "lock" | "info";
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="finance-state" role={icon === "info" ? "alert" : undefined}>
      <span className={`finance-stateicon ${icon === "info" ? "warn" : ""}`} aria-hidden="true">
        {icon === "info" ? <WarningIcon /> : <Icon name={icon} size={20} />}
      </span>
      <h2>{title}</h2>
      {detail ? <p>{detail}</p> : null}
      {action}
    </div>
  );
}

function WarningIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4 3 19h18L12 4Z" />
      <path d="M12 10v4M12 16.5h.01" />
    </svg>
  );
}

export function FinanceTableSkeleton() {
  return (
    <div className="card finance-skel" role="status" aria-live="polite">
      <span className="sr-only">Loading payments</span>
      {["a", "b", "c", "d", "e"].map((key) => (
        <div key={key} className="finance-skelrow">
          <span className="finance-skelavatar" />
          <span className="finance-skelline" />
          <span className="finance-skelpill" />
          <span className="finance-skeldate" />
        </div>
      ))}
    </div>
  );
}
