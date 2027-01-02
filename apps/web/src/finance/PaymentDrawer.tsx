"use client";

import { FEE_NOTE_MAX, type RegistrationPayment } from "@sm/contracts";
import { useState } from "react";
import { Drawer } from "@/ui/Drawer";
import { FinanceState } from "./FinanceStates";
import {
  displayCents,
  divisionLabel,
  historyLines,
  latestPaymentFacts,
  paymentStatusLabel,
  playerName,
  registrationNote,
} from "./view";

type MarkMethod = "cash" | "cheque";

export function PaymentDrawer({
  open,
  orgId,
  orgAdmin,
  payment,
  loading,
  errorKind,
  errorTitle,
  errorDetail,
  actionError,
  busy,
  onRetry,
  onClose,
  onMark,
  onUndo,
}: {
  open: boolean;
  orgId: string;
  orgAdmin: boolean;
  payment: RegistrationPayment | undefined;
  loading: boolean;
  errorKind: "denied" | "missing" | "error" | null;
  errorTitle: string | null;
  errorDetail: string | null;
  actionError: string | null;
  busy: boolean;
  onRetry: () => void;
  onClose: () => void;
  onMark: (method: MarkMethod, note: string | null) => void;
  onUndo: () => void;
}) {
  const title = payment ? playerName(payment.child) : "Payment";
  const status = payment ? paymentStatusLabel(payment.status) : "";
  const ended = payment ? registrationNote(payment.registrationStatus) : null;
  const facts = payment ? latestPaymentFacts(payment) : null;
  const showMark = Boolean(orgAdmin && payment?.can.markPaid);
  const showUndo = Boolean(orgAdmin && payment?.can.undoMark);
  const [confirm, setConfirm] = useState<"mark" | "undo" | null>(null);
  const [method, setMethod] = useState<MarkMethod | null>(null);
  const [note, setNote] = useState("");
  const registrationId = payment?.registrationId ?? null;
  const canKey = `${payment?.can.markPaid ?? false}:${payment?.can.undoMark ?? false}`;
  const [seenRegistrationId, setSeenRegistrationId] = useState(registrationId);
  const [seenCanKey, setSeenCanKey] = useState(canKey);
  if (!open && (confirm !== null || method !== null || note !== "")) {
    setConfirm(null);
    setMethod(null);
    setNote("");
  }
  if (registrationId !== seenRegistrationId || canKey !== seenCanKey) {
    setSeenRegistrationId(registrationId);
    setSeenCanKey(canKey);
    setConfirm(null);
    setMethod(null);
    setNote("");
  }

  const footer =
    payment && (showMark || showUndo) ? (
      <>
        {showMark && confirm !== "mark" ? (
          <button
            type="button"
            className="btn btn-blue"
            disabled={busy}
            onClick={() => setConfirm("mark")}
          >
            Mark as paid
          </button>
        ) : null}
        {showUndo && confirm !== "undo" ? (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => setConfirm("undo")}
          >
            Undo mark paid
          </button>
        ) : null}
      </>
    ) : null;

  return (
    <Drawer
      // TODO after 211 PR 2: className="regdrawer"
      open={open}
      kicker="Transaction"
      title={title}
      sub={
        payment ? (
          <>
            {divisionLabel(payment.divisionName)}
            {ended ? ` · ${ended}` : ""}
            {" · "}
            <span className={`pill finance-status ${payment.status ?? ""}`}>
              <span className="finance-dot" aria-hidden="true" />
              {status}
            </span>
          </>
        ) : null
      }
      onClose={onClose}
      footer={footer}
    >
      {loading ? (
        <div className="finance-skel" role="status" aria-live="polite">
          <span className="sr-only">Loading payment</span>
          <span />
          <span />
          <span />
        </div>
      ) : null}
      {errorTitle ? (
        <FinanceState
          icon={errorKind === "denied" ? "lock" : "search"}
          title={errorTitle}
          {...(errorDetail ? { detail: errorDetail } : {})}
          action={
            errorKind === "denied" ? (
              <a className="btn btn-ghost" href={`/orgs/${orgId}/overview`}>
                Go to your overview
              </a>
            ) : errorKind === "missing" ? (
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Back to Transactions
              </button>
            ) : (
              <button type="button" className="btn btn-blue" onClick={onRetry}>
                Try again
              </button>
            )
          }
        />
      ) : null}
      {payment ? (
        <>
          {payment.paidTwice ? (
            <p className="drawer-note">Paid twice. This is a record only.</p>
          ) : null}
          <section className="drawer-block">
            <h3>Athlete & team</h3>
            <div className="drawer-row">
              <span className="lbl">Player</span>
              <span className="val">{playerName(payment.child)}</span>
            </div>
            <div className="drawer-row">
              <span className="lbl">Division</span>
              <span className="val">{divisionLabel(payment.divisionName)}</span>
            </div>
            <div className="drawer-row">
              <span className="lbl">Season</span>
              <span className="val">{payment.seasonName}</span>
            </div>
          </section>
          <section className="drawer-block">
            <h3>Payment</h3>
            <div className="drawer-row">
              <span className="lbl">Status</span>
              <span className="val">{status}</span>
            </div>
            {facts?.method ? (
              <div className="drawer-row">
                <span className="lbl">Method</span>
                <span className="val">{facts.method}</span>
              </div>
            ) : null}
            {facts?.dateLabel ? (
              <div className="drawer-row">
                <span className="lbl">Date</span>
                <span className="val">{facts.dateLabel}</span>
              </div>
            ) : null}
            {facts?.amountLabel ? (
              <div className="drawer-row">
                <span className="lbl">Amount</span>
                <span className="val tabular">{facts.amountLabel}</span>
              </div>
            ) : null}
            {payment.feeCents !== null ? (
              <div className="drawer-row">
                <span className="lbl">Season fee</span>
                <span className="val tabular">{displayCents(payment.feeCents)}</span>
              </div>
            ) : null}
          </section>
          {confirm === "mark" && showMark ? (
            <section className="drawer-block finance-confirm">
              <h3>Mark as paid</h3>
              <fieldset className="finance-methods">
                <legend>How was it paid?</legend>
                <label>
                  <input
                    type="radio"
                    name="mark-method"
                    checked={method === "cash"}
                    disabled={busy}
                    onChange={() => setMethod("cash")}
                  />
                  Cash
                </label>
                <label>
                  <input
                    type="radio"
                    name="mark-method"
                    checked={method === "cheque"}
                    disabled={busy}
                    onChange={() => setMethod("cheque")}
                  />
                  Cheque
                </label>
              </fieldset>
              <label className="finance-note">
                Note (optional)
                <input
                  className="input"
                  value={note}
                  maxLength={FEE_NOTE_MAX}
                  disabled={busy}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <div className="finance-confirmactions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    setConfirm(null);
                    setMethod(null);
                    setNote("");
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-blue"
                  disabled={busy || method === null}
                  onClick={() => {
                    if (!method) return;
                    const trimmed = note.trim();
                    onMark(method, trimmed === "" ? null : trimmed);
                  }}
                >
                  Mark paid
                </button>
              </div>
            </section>
          ) : null}
          {confirm === "undo" && showUndo ? (
            <section className="drawer-block finance-confirm">
              <h3>Undo mark paid</h3>
              <p>The fee will show as unpaid again.</p>
              <div className="finance-confirmactions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() => setConfirm(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-blue"
                  disabled={busy}
                  onClick={() => onUndo()}
                >
                  Undo mark paid
                </button>
              </div>
            </section>
          ) : null}
          {actionError ? (
            <p className="finance-actionerror" role="alert">
              {actionError}
            </p>
          ) : null}
          <section className="drawer-block">
            <h3>Payment history</h3>
            {payment.history.length === 0 ? (
              <p className="finance-detail">No payment history yet.</p>
            ) : (
              payment.history.map((item, index) => {
                const line = historyLines(item);
                return (
                  <div
                    // History items have no ids; the API order is shown as returned.
                    // biome-ignore lint/suspicious/noArrayIndexKey: history has no stable id
                    key={index}
                    className="history-item"
                  >
                    <div className="finance-name">{line.title}</div>
                    {line.detail ? <div className="finance-detail">{line.detail}</div> : null}
                  </div>
                );
              })
            )}
          </section>
        </>
      ) : null}
    </Drawer>
  );
}
