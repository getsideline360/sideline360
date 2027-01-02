import type { ReactNode } from "react";

/** Admin page header from portal ui.tsx PageHead (29c95fd). Data comes in as props. */
export function AdminPageHead({
  kicker,
  title,
  sub,
  actions,
}: {
  kicker: string;
  title: string;
  sub?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="rhead">
      <div>
        <div className="k">{kicker}</div>
        <h1>{title}</h1>
        {sub ? <div className="acc">{sub}</div> : null}
      </div>
      {actions ? <div className="cta">{actions}</div> : null}
    </div>
  );
}

/** Registration page header from portal flowUi.tsx PageHead (29c95fd). */
export function RegistrationPageHead({
  kicker,
  title,
  sub,
}: {
  kicker: string;
  title: string;
  sub: string;
}) {
  return (
    <div className="phead">
      <div>
        <div className="k">{kicker}</div>
        <h1>{title}</h1>
      </div>
      <div className="sub">{sub}</div>
    </div>
  );
}
