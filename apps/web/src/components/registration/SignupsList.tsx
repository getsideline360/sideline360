"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { registrationApi } from "@/lib/registration-api";
import { signupsApi } from "@/lib/signups-api";
import {
  athleteName,
  buildSignupRows,
  chipCounts,
  filterSignupRows,
  initials,
  mapSignupFailure,
  pageSignupRows,
  paymentLabel,
  type SignupChip,
  waiverLabel,
} from "@/lib/signups-view";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import { ErrorState } from "@/ui/States";
import { registrationStatus, sportLabel } from "./labels";
import { NotFoundCard } from "./NotFoundCard";
import { HubState } from "./RegistrationHub";
import { SignupDrawer } from "./SignupDrawer";

export function SignupsList({ orgId, seasonId }: { orgId: string; seasonId: string }) {
  const [chip, setChip] = useState<SignupChip>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);

  const season = useQuery({
    queryKey: ["season", orgId, seasonId],
    queryFn: () => registrationApi.season(orgId, seasonId),
  });
  const list = useQuery({
    queryKey: ["signups", orgId, seasonId],
    queryFn: () => signupsApi.list(orgId, seasonId),
  });
  const payments = useQuery({
    queryKey: ["payments", orgId, seasonId],
    queryFn: () => signupsApi.payments(orgId, seasonId),
  });
  const signatures = useQuery({
    queryKey: ["signatures", orgId, seasonId],
    queryFn: () => signupsApi.signatures(orgId, seasonId),
  });
  const waivers = useQuery({
    queryKey: ["waivers", orgId, seasonId],
    queryFn: () => registrationApi.waivers(orgId, seasonId),
  });

  const rows = useMemo(() => {
    if (!list.data) return [];
    return buildSignupRows({
      list: list.data,
      payments: payments.data?.rows ?? null,
      signatures: signatures.data ?? null,
      waivers: waivers.data ?? null,
    });
  }, [list.data, payments.data, signatures.data, waivers.data]);

  const filtered = useMemo(() => filterSignupRows(rows, chip, search), [rows, chip, search]);
  const paged = pageSignupRows(filtered, page);
  const counts = chipCounts(rows);
  const status = registrationStatus(season.data?.registration ?? null);
  const loadError =
    season.error ?? list.error ?? payments.error ?? signatures.error ?? waivers.error;
  const mapped = loadError ? mapSignupFailure(loadError) : null;
  const loading =
    season.isPending ||
    list.isPending ||
    payments.isPending ||
    signatures.isPending ||
    waivers.isPending;

  if (mapped?.kind === "denied") {
    return (
      <ErrorState
        title="Registrations are managed by admins"
        detail="Only Org Admins for this club can open this page."
      />
    );
  }
  if (mapped?.kind === "not-found" || mapped?.kind === "gone") {
    return <NotFoundCard orgId={orgId} />;
  }

  return (
    <div className="signupslist">
      <p className="regback">
        <Link className="regbacklink" href={`/orgs/${orgId}/registrations`}>
          ‹ Registrations hub
        </Link>
      </p>
      <AdminPageHead
        kicker={
          season.data
            ? `${sportLabel(season.data.sport)} Registration · ${season.data.name}`
            : "Registration"
        }
        title="Sign-ups"
        sub="Every athlete registered through this registration, with payment and waiver status."
        actions={
          <>
            <span className={`regstatus ${status.key}`}>{status.label}</span>
            <Link className="btn btn-ghost" href={`/orgs/${orgId}/registrations/${seasonId}`}>
              Manage setup
            </Link>
          </>
        }
      />

      <div className="regtoolbar">
        <div className="regtabs" role="tablist" aria-label="Sign-up filters">
          {(
            [
              ["all", `All ${counts.all}`],
              ["waiver-missing", `Waiver missing ${counts["waiver-missing"]}`],
              ["payment-issue", `Payment issue ${counts["payment-issue"]}`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={chip === key}
              className={`regtab${chip === key ? " on" : ""}`}
              onClick={() => {
                setChip(key);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="regsearch">
          <span className="sr-only">Search athlete or guardian</span>
          <Icon name="search" size={16} />
          <input
            className="input"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search athlete or guardian..."
          />
        </label>
      </div>

      {loading ? (
        <div className="card regcard" role="status" aria-live="polite">
          <div className="portalskeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="sr-only">Loading sign-ups</p>
        </div>
      ) : loadError ? (
        <div className="card regcard">
          <HubState
            icon="alert"
            tone="error"
            title="Couldn't load sign-ups"
            detail="Check your connection and try again."
            action={
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => {
                  void season.refetch();
                  void list.refetch();
                  void payments.refetch();
                  void signatures.refetch();
                  void waivers.refetch();
                }}
              >
                Try again
              </button>
            }
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="card regcard">
          <HubState
            icon="inbox"
            title="No sign-ups yet"
            detail="Share the public link to start receiving registrations."
            action={
              season.data?.registration?.link ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    const link = season.data?.registration?.link;
                    if (link) void navigator.clipboard.writeText(link);
                  }}
                >
                  Copy public link
                </button>
              ) : null
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card regcard">
          <HubState
            icon={search ? "search" : "inbox"}
            title={search ? `No sign-ups match "${search}"` : "No sign-ups match this filter"}
            detail="Clear the search or choose All."
            action={
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setSearch("");
                  setChip("all");
                  setPage(1);
                }}
              >
                {search ? "Clear search" : "Show all"}
              </button>
            }
          />
        </div>
      ) : (
        <div className="card regcard">
          <table className="regtable signuptable">
            <thead>
              <tr>
                <th>Athlete</th>
                <th>Division</th>
                <th>Payment</th>
                <th>Waivers</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.pageRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <button
                      type="button"
                      className="signupathlete"
                      onClick={() => setOpenId(row.id)}
                    >
                      <span className="signupmark" aria-hidden="true">
                        {initials(row.firstName, row.lastName)}
                      </span>
                      <span>
                        <strong>{athleteName(row)}</strong>
                        <span className="regmeta">
                          Guardian: {row.guardianNames.join(", ") || "—"}
                        </span>
                      </span>
                    </button>
                  </td>
                  <td>{row.divisionName ?? "Needs a division"}</td>
                  <td>{paymentLabel(row.payment)}</td>
                  <td>{waiverLabel(row.waiverSigned, row.waiverRequired)}</td>
                  <td>
                    <span className={`signupstatus ${row.statusKey}`}>{row.statusLabel}</span>
                  </td>
                  <td className="regactions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setOpenId(row.id)}
                    >
                      View
                    </button>
                    <div className="regmenuwrap">
                      <button
                        type="button"
                        className="btn btn-ghost regmore"
                        aria-label={`More actions for ${athleteName(row)}`}
                        aria-expanded={menuId === row.id}
                        onClick={() => setMenuId(menuId === row.id ? null : row.id)}
                      >
                        •••
                      </button>
                      {menuId === row.id ? (
                        <div className="regmenu" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className="regmenuitem"
                            onClick={() => {
                              setOpenId(row.id);
                              setMenuId(null);
                            }}
                          >
                            View
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="signuppager">
            <span>
              Showing {paged.from}–{paged.to} of {filtered.length} sign-ups
            </span>
            <div className="signuppageracts">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={paged.page <= 1}
                onClick={() => setPage(paged.page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={paged.page >= paged.pageCount}
                onClick={() => setPage(paged.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <SignupDrawer
        orgId={orgId}
        seasonId={seasonId}
        registrationId={openId}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
