"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/ui/icons";
import { FinanceState, FinanceTableSkeleton } from "./FinanceStates";
import {
  fetchRegistrationPayment,
  fetchSeasonPayments,
  markPayment,
  undoMarkPayment,
} from "./finance-api";
import { PaymentDrawer } from "./PaymentDrawer";
import {
  actionErrorCopy,
  failureCopy,
  filterRows,
  isAlreadyMarkedError,
  isAlreadyUndoneError,
  mapFinanceFailure,
  pageCount,
  pageSlice,
  playerInitials,
  type StatusFilter,
  summaryCards,
  toListItem,
} from "./view";
import "./finance.css";

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid" },
  { id: "unpaid", label: "Unpaid" },
  { id: "refunded", label: "Refunded" },
];

export function FinancePage({
  orgId,
  seasonId,
  seasonName,
}: {
  orgId: string;
  seasonId: string | null;
  seasonName: string | null;
}) {
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const scope = `${orgId}:${seasonId ?? ""}`;
  const [seenScope, setSeenScope] = useState(scope);
  if (scope !== seenScope) {
    setSeenScope(scope);
    setPage(1);
    setOpenId(null);
    setActionError(null);
  }

  const list = useQuery({
    queryKey: ["season-payments", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchSeasonPayments(orgId, seasonId as string),
    retry: false,
  });

  const detail = useQuery({
    queryKey: ["registration-payment", orgId, seasonId, openId],
    enabled: Boolean(seasonId && openId),
    queryFn: () => fetchRegistrationPayment(orgId, seasonId as string, openId as string),
    retry: false,
  });

  const filtered = useMemo(
    () => (list.data ? filterRows(list.data.rows, status, query) : []),
    [list.data, status, query],
  );
  const pages = pageCount(filtered.length);
  const currentPage = Math.min(page, pages);
  const visible = pageSlice(filtered, currentPage).map((row) => ({
    ...toListItem(row),
    initials: playerInitials(row.child),
  }));

  async function refreshAfterWrite() {
    await Promise.all([list.refetch(), detail.refetch()]);
  }

  async function onMark(method: "cash" | "cheque", note: string | null) {
    if (!seasonId || !openId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      await markPayment(orgId, seasonId, openId, { method, note });
      await refreshAfterWrite();
    } catch (error) {
      if (isAlreadyMarkedError(error)) {
        await refreshAfterWrite();
      }
      setActionError(actionErrorCopy(error, "mark"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function onUndo() {
    if (!seasonId || !openId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      await undoMarkPayment(orgId, seasonId, openId);
      await refreshAfterWrite();
    } catch (error) {
      if (isAlreadyUndoneError(error)) {
        await refreshAfterWrite();
      }
      setActionError(actionErrorCopy(error, "undo"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (!seasonId) {
    return (
      <div className="finance">
        <p className="finance-sub">Season payments for this club. Admin only.</p>
        <FinanceState
          icon="search"
          title="No season selected"
          detail="Choose a season to see payments."
        />
      </div>
    );
  }

  if (list.isPending) {
    return (
      <div className="finance">
        <p className="finance-sub">Season payments for this club. Admin only.</p>
        <FinanceTableSkeleton />
      </div>
    );
  }

  if (list.error || !list.data) {
    const kind = mapFinanceFailure(list.error, "list");
    const copy = failureCopy(kind);
    return (
      <div className="finance">
        <p className="finance-sub">Season payments for this club. Admin only.</p>
        <FinanceState
          icon={kind === "denied" ? "lock" : "info"}
          title={copy.title}
          detail={copy.detail}
          action={
            kind === "denied" ? (
              <a className="btn btn-ghost" href={`/orgs/${orgId}/overview`}>
                Go to your overview
              </a>
            ) : (
              <button type="button" className="btn btn-blue" onClick={() => void list.refetch()}>
                Try again
              </button>
            )
          }
        />
      </div>
    );
  }

  const cards = summaryCards(list.data.summary);
  const seasonLabel = seasonName ?? list.data.season.name;
  const emptySeason = list.data.rows.length === 0;
  const emptyFilter = !emptySeason && filtered.length === 0;
  const detailKind = detail.error ? mapFinanceFailure(detail.error, "detail") : null;
  const detailFailure = detailKind ? failureCopy(detailKind) : null;
  const searchTerm = query.trim();

  return (
    <div className="finance">
      <p className="finance-sub">Season payments for this club. Admin only.</p>
      <div className="finance-tabs" role="tablist" aria-label="Finance sections">
        <button type="button" className="finance-tab on" role="tab" aria-selected="true">
          Transactions
        </button>
      </div>
      <div className="finance-summary">
        {cards.map((card) => (
          <article key={card.key} className="card finance-card">
            <div className="k">{card.label}</div>
            <div className="n">{card.count}</div>
            <div className="a">{card.amountLabel}</div>
          </article>
        ))}
      </div>
      <section className="card finance-panel">
        <div className="finance-panelhead">
          <h2>Transactions · {seasonLabel}</h2>
          <div className="finance-count">
            {filtered.length} of {list.data.rows.length}
          </div>
        </div>
        <div className="finance-tools">
          <label className="finance-search">
            <span className="sr-only">Search player, division or status</span>
            <Icon name="search" size={16} />
            <input
              className="input"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search player, division or status"
            />
          </label>
          <fieldset className="finance-filters">
            <legend className="sr-only">Status</legend>
            {FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={status === filter.id ? "on" : undefined}
                aria-pressed={status === filter.id}
                onClick={() => {
                  setStatus(filter.id);
                  setPage(1);
                }}
              >
                {filter.label}
              </button>
            ))}
          </fieldset>
        </div>
        {emptySeason ? (
          <FinanceState
            icon="search"
            title={`No transactions for ${seasonLabel} yet`}
            detail="Payments appear here after the first registration."
          />
        ) : null}
        {emptyFilter ? (
          <FinanceState
            icon="search"
            title={
              searchTerm
                ? `No transactions match "${searchTerm}"`
                : "No transactions match this filter."
            }
            detail="Check the spelling or clear the filters."
            action={
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                }}
              >
                Clear filters
              </button>
            }
          />
        ) : null}
        {!emptySeason && !emptyFilter ? (
          <>
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Open</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={row.registrationId}
                    data-registration-id={row.registrationId}
                    tabIndex={0}
                    onClick={() => {
                      setActionError(null);
                      setOpenId(row.registrationId);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setActionError(null);
                        setOpenId(row.registrationId);
                      }
                    }}
                  >
                    <td>
                      <div className="finance-player">
                        <span className="finance-avatar" aria-hidden="true">
                          {row.initials}
                        </span>
                        <div>
                          <div className="finance-name">{row.playerName}</div>
                          <div className="finance-detail">{row.detail}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`pill finance-status ${row.status}`}>
                        <span className="finance-dot" aria-hidden="true" />
                        {row.statusLabel}
                      </span>
                    </td>
                    <td>{row.dateLabel}</td>
                    <td className="finance-open">
                      <Icon name="chevron" size={16} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="finance-foot">
              <div className="finance-count">
                Showing {visible.length} of {filtered.length}
              </div>
              <div className="finance-pager">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={currentPage >= pages}
                  onClick={() => setPage((value) => Math.min(pages, value + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>
      <PaymentDrawer
        open={openId !== null}
        orgId={orgId}
        payment={detail.data}
        loading={Boolean(openId) && detail.isPending}
        errorKind={
          detailKind === "denied" || detailKind === "missing"
            ? detailKind
            : detailKind
              ? "error"
              : null
        }
        errorTitle={detailFailure?.title ?? null}
        errorDetail={detailFailure?.detail ?? null}
        actionError={actionError}
        busy={busy}
        onRetry={() => void detail.refetch()}
        onClose={() => {
          setOpenId(null);
          setActionError(null);
        }}
        onMark={(method, note) => void onMark(method, note)}
        onUndo={() => void onUndo()}
      />
    </div>
  );
}
