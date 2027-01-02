"use client";

import type { RegistrationPayment } from "@sm/contracts";
import { Drawer } from "@/ui/Drawer";
import { EmptyState, ErrorState } from "@/ui/States";
import {
  displayCents,
  divisionLabel,
  historyLines,
  latestPaymentFacts,
  paymentStatusLabel,
  playerName,
  registrationNote,
} from "./view";

export function PaymentDrawer({
  open,
  payment,
  loading,
  errorTitle,
  errorDetail,
  onRetry,
  onClose,
}: {
  open: boolean;
  payment: RegistrationPayment | undefined;
  loading: boolean;
  errorTitle: string | null;
  errorDetail: string | null;
  onRetry: () => void;
  onClose: () => void;
}) {
  const title = payment ? playerName(payment.child) : "Payment";
  const status = payment ? paymentStatusLabel(payment.status) : "";
  const ended = payment ? registrationNote(payment.registrationStatus) : null;
  const facts = payment ? latestPaymentFacts(payment) : null;

  return (
    <Drawer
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
    >
      {loading ? (
        <div className="finance-skel" role="status" aria-live="polite">
          <span />
          <span />
          <span />
        </div>
      ) : null}
      {errorTitle ? (
        errorTitle === "Transaction not found" ? (
          errorDetail ? (
            <EmptyState title={errorTitle} detail={errorDetail} />
          ) : (
            <EmptyState title={errorTitle} />
          )
        ) : errorDetail ? (
          <ErrorState title={errorTitle} detail={errorDetail} onRetry={onRetry} />
        ) : (
          <ErrorState title={errorTitle} onRetry={onRetry} />
        )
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
              <span>{playerName(payment.child)}</span>
            </div>
            <div className="drawer-row">
              <span className="lbl">Division</span>
              <span>{divisionLabel(payment.divisionName)}</span>
            </div>
            <div className="drawer-row">
              <span className="lbl">Season</span>
              <span>{payment.seasonName}</span>
            </div>
          </section>
          <section className="drawer-block">
            <h3>Payment</h3>
            <div className="drawer-row">
              <span className="lbl">Status</span>
              <span>{status}</span>
            </div>
            {facts?.method ? (
              <div className="drawer-row">
                <span className="lbl">Method</span>
                <span>{facts.method}</span>
              </div>
            ) : null}
            {facts?.dateLabel ? (
              <div className="drawer-row">
                <span className="lbl">Date</span>
                <span>{facts.dateLabel}</span>
              </div>
            ) : null}
            {facts?.amountLabel ? (
              <div className="drawer-row">
                <span className="lbl">Amount</span>
                <span className="tabular">{facts.amountLabel}</span>
              </div>
            ) : null}
            {payment.feeCents !== null ? (
              <div className="drawer-row">
                <span className="lbl">Season fee</span>
                <span className="tabular">{displayCents(payment.feeCents)}</span>
              </div>
            ) : null}
          </section>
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
