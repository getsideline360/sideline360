"use client";

import type { SeasonCard, SeasonDetail } from "@sm/contracts";
import { SPORTS, type Sport } from "@sm/domain";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import { registrationApi } from "@/lib/registration-api";
import { mapSetupFailure, newId, seasonCreateBody } from "@/lib/registration-setup";
import { Drawer } from "@/ui/Drawer";
import { Icon } from "@/ui/icons";
import { Modal } from "@/ui/Modal";
import { AdminPageHead } from "@/ui/PageHead";
import { ErrorState } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import { registrationStatus, shortDate, sportLabel } from "./labels";
import { NotFoundCard } from "./NotFoundCard";

type HubTab = "active" | "closed" | "archived";

export function RegistrationHub({
  orgId,
  orgName,
  seasons,
  canManage,
}: {
  orgId: string;
  orgName: string;
  seasons: SeasonCard[];
  canManage: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<HubTab>("active");
  const [search, setSearch] = useState("");
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [cloneFrom, setCloneFrom] = useState<SeasonCard | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    version: number;
    count: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const archived = useQuery({
    queryKey: ["archived-seasons", orgId],
    queryFn: () => registrationApi.archived(orgId),
  });

  const currentDetails = useQueries({
    queries: seasons.map((season) => ({
      queryKey: ["season", orgId, season.id],
      queryFn: () => registrationApi.season(orgId, season.id),
    })),
  });
  const listed = tab === "archived" ? (archived.data?.items ?? []) : seasons;
  const details = useQueries({
    queries: listed.map((season) => ({
      queryKey: ["season", orgId, season.id],
      queryFn: () => registrationApi.season(orgId, season.id),
    })),
  });

  const rows = listed.map((season, index) => ({
    card: season,
    detail: details[index]?.data ?? null,
    loading: details[index]?.isPending ?? false,
    error: details[index]?.error ?? null,
  }));

  const seasonChoices = useMemo(() => {
    const seen = new Map<string, string>();
    for (const season of seasons) seen.set(season.id, season.name);
    for (const season of archived.data?.items ?? []) seen.set(season.id, season.name);
    return [...seen.entries()];
  }, [seasons, archived.data?.items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const status = registrationStatus(row.detail?.registration ?? null);
      if (tab === "active" && status.key === "closed") return false;
      if (tab === "closed" && status.key !== "closed") return false;
      if (seasonFilter !== "all" && row.card.id !== seasonFilter) return false;
      if (!q) return true;
      return row.card.name.toLowerCase().includes(q);
    });
  }, [rows, search, tab, seasonFilter]);

  const loading =
    (tab === "archived" && archived.isPending) ||
    details.some((item) => item.isPending) ||
    currentDetails.some((item) => item.isPending);
  const loadError = archived.error ?? details.find((item) => item.error)?.error ?? null;
  const loadFailure = loadError ? mapSetupFailure(loadError) : null;
  const denied = loadFailure?.kind === "denied";
  const missing = loadFailure?.kind === "not-found";

  const counts = {
    active: seasons.filter(
      (_, i) => registrationStatus(currentDetails[i]?.data?.registration ?? null).key !== "closed",
    ).length,
    closed: seasons.filter(
      (_, i) => registrationStatus(currentDetails[i]?.data?.registration ?? null).key === "closed",
    ).length,
    archived: archived.data?.items.length ?? 0,
  };

  const selectedSeason = seasonChoices.find(([id]) => id === seasonFilter)?.[1];
  const pageCount = seasons.length;
  const subtitleSeason = selectedSeason ?? seasons[0]?.name;
  const subtitle = subtitleSeason
    ? `${pageCount} registration page${pageCount === 1 ? "" : "s"} for ${subtitleSeason}. Open a registration to manage setup, or view its sign-ups.`
    : "Open a registration to manage setup, or view its sign-ups.";

  if (denied) {
    return (
      <ErrorState
        title="Registrations are managed by admins"
        detail="Only Org Admins for this club can open this page."
      />
    );
  }

  if (missing) {
    return <NotFoundCard orgId={orgId} />;
  }

  return (
    <div className="reghub">
      <AdminPageHead
        kicker={`${orgName}${seasons[0] ? ` · ${seasons[0].name}` : ""}`}
        title="Registrations"
        sub={subtitle}
        actions={
          canManage ? (
            <button type="button" className="btn btn-blue" onClick={() => setCreateOpen(true)}>
              <Icon name="plus" size={16} />
              New Registration
            </button>
          ) : null
        }
      />

      <div className="regtoolbar">
        <div className="regfilters">
          <label className="regseason">
            <span>Season</span>
            <select
              className="input"
              value={seasonFilter}
              onChange={(event) => setSeasonFilter(event.target.value)}
            >
              <option value="all">All seasons</option>
              {seasonChoices.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="regtabs" role="tablist" aria-label="Registration status">
            {(
              [
                ["active", `Active ${counts.active}`],
                ["closed", `Closed ${counts.closed}`],
                ["archived", `Archived ${counts.archived}`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`regtab${tab === key ? " on" : ""}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="regsearch">
          <span className="sr-only">Search registrations</span>
          <Icon name="search" size={16} />
          <input
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search registrations..."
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
          <p className="sr-only">Loading registrations</p>
        </div>
      ) : loadError ? (
        <div className="card regcard">
          <HubState
            icon="alert"
            tone="error"
            title="Couldn't load registrations"
            detail="Check your connection and try again."
            action={
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => {
                  void archived.refetch();
                  for (const item of details) void item.refetch();
                }}
              >
                Try again
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card regcard">
          <HubState
            icon={search ? "search" : "inbox"}
            title={
              search
                ? `No registrations match "${search}"`
                : tab === "closed"
                  ? "No closed registrations"
                  : tab === "archived"
                    ? "No archived seasons"
                    : "No registrations yet"
            }
            detail={
              search
                ? "Check the spelling, or clear the search."
                : tab === "closed"
                  ? "Registrations move here after their close date or when an admin closes them."
                  : "Create a season to start registration setup."
            }
            action={
              search ? (
                <button type="button" className="btn btn-ghost" onClick={() => setSearch("")}>
                  Clear search
                </button>
              ) : tab === "closed" ? (
                <button type="button" className="btn btn-ghost" onClick={() => setTab("active")}>
                  Show active
                </button>
              ) : canManage && tab === "active" ? (
                <button type="button" className="btn btn-blue" onClick={() => setCreateOpen(true)}>
                  New Registration
                </button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="card regcard">
          <table className="regtable">
            <thead>
              <tr>
                <th>Registration</th>
                <th>Status</th>
                <th>Divisions</th>
                <th className="regnowrap">Sign-ups</th>
                <th className="regnowrap">Fee</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const status = registrationStatus(row.detail?.registration ?? null);
                const count = row.detail?.registration?.registeredCount;
                return (
                  <tr key={row.card.id}>
                    <td className="regnamecell">
                      <button
                        type="button"
                        className="regname"
                        onClick={() => setDetailId(row.card.id)}
                      >
                        {row.card.name}
                      </button>
                      <div className="regmeta regnowrap">
                        {sportLabel(row.card.sport)} · {shortDate(row.card.startDate)} –{" "}
                        {shortDate(row.card.endDate)}
                      </div>
                    </td>
                    <td className="regstatuscell" data-label="Status">
                      <span className={`regstatus ${status.key}`}>{status.label}</span>
                    </td>
                    <td className="regdivcell" data-label="Divisions">
                      {row.card.divisionCount}
                    </td>
                    <td className="regnowrap regcountcell" data-label="Sign-ups">
                      <Link
                        className="regsignup"
                        href={`/orgs/${orgId}/registrations/${row.card.id}/signups`}
                      >
                        <span className="regfiginline">
                          {count === undefined || count === null ? "—" : `${count} sign-ups`}
                        </span>
                        <span className="regfigstack">
                          <strong>{count ?? "—"}</strong>
                          <span>sign-ups</span>
                        </span>
                        <Icon name="chevron" size={14} />
                      </Link>
                    </td>
                    <td className="regnowrap regfeecell" data-label="Fee">
                      <FeeCell orgId={orgId} seasonId={row.card.id} />
                    </td>
                    <td className="regactions">
                      <Link
                        className="btn btn-ghost"
                        href={`/orgs/${orgId}/registrations/${row.card.id}`}
                      >
                        Manage
                      </Link>
                      <div className="regmenuwrap">
                        <button
                          type="button"
                          className="btn btn-ghost regmore"
                          aria-label={`More actions for ${row.card.name}`}
                          aria-expanded={menuId === row.card.id}
                          onClick={() => setMenuId(menuId === row.card.id ? null : row.card.id)}
                        >
                          •••
                        </button>
                        {menuId === row.card.id ? (
                          <div className="regmenu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="regmenuitem"
                              onClick={() => {
                                setDetailId(row.card.id);
                                setMenuId(null);
                              }}
                            >
                              <Icon name="eye" size={16} />
                              View details
                            </button>
                            <Link
                              role="menuitem"
                              className="regmenuitem"
                              href={`/orgs/${orgId}/registrations/${row.card.id}/signups`}
                            >
                              <Icon name="chevron" size={16} />
                              View sign-ups
                            </Link>
                            <Link
                              role="menuitem"
                              className="regmenuitem"
                              href={`/orgs/${orgId}/registrations/${row.card.id}`}
                            >
                              <Icon name="edit" size={16} />
                              Manage setup
                            </Link>
                            {row.detail?.registration?.link ? (
                              <>
                                <a
                                  role="menuitem"
                                  className="regmenuitem"
                                  href={row.detail.registration.link}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Preview form
                                </a>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="regmenuitem"
                                  onClick={() => {
                                    const link = row.detail?.registration?.link;
                                    if (link) void navigator.clipboard.writeText(link);
                                    toast("Public link copied");
                                    setMenuId(null);
                                  }}
                                >
                                  Copy public link
                                </button>
                              </>
                            ) : null}
                            <button
                              type="button"
                              role="menuitem"
                              className="regmenuitem"
                              onClick={() => {
                                setCloneFrom(row.card);
                                setMenuId(null);
                              }}
                            >
                              Clone
                            </button>
                            {tab === "archived" ? (
                              <button
                                type="button"
                                role="menuitem"
                                className="regmenuitem"
                                onClick={() => {
                                  const version = row.detail?.version;
                                  if (!version) return;
                                  void registrationApi
                                    .restoreSeason(orgId, row.card.id, { expectedVersion: version })
                                    .then(() => {
                                      toast("Season restored");
                                      void queryClient.invalidateQueries({
                                        queryKey: ["archived-seasons", orgId],
                                      });
                                      void queryClient.invalidateQueries({
                                        queryKey: ["admin-org", orgId],
                                      });
                                      void queryClient.invalidateQueries({
                                        queryKey: ["season", orgId],
                                      });
                                    })
                                    .catch(() => setActionError("Could not restore this season."));
                                  setMenuId(null);
                                }}
                              >
                                Restore
                              </button>
                            ) : (
                              <button
                                type="button"
                                role="menuitem"
                                className="regmenuitem"
                                onClick={() => {
                                  const version = row.detail?.version;
                                  if (!version) return;
                                  void registrationApi
                                    .archiveSeason(orgId, row.card.id, { expectedVersion: version })
                                    .then(() => {
                                      toast("Season archived");
                                      void queryClient.invalidateQueries({
                                        queryKey: ["archived-seasons", orgId],
                                      });
                                      void queryClient.invalidateQueries({
                                        queryKey: ["admin-org", orgId],
                                      });
                                      void queryClient.invalidateQueries({
                                        queryKey: ["season", orgId],
                                      });
                                    })
                                    .catch(() => setActionError("Could not archive this season."));
                                  setMenuId(null);
                                }}
                              >
                                Archive
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              className="regmenuitem signupdanger"
                              onClick={() => {
                                const version = row.detail?.version;
                                if (!version) return;
                                setDeleteTarget({
                                  id: row.card.id,
                                  name: row.card.name,
                                  version,
                                  count: row.detail?.registration?.registeredCount ?? 0,
                                });
                                setMenuId(null);
                              }}
                            >
                              Delete…
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="regstatusnote">
            Status labels match the Admin Overview: Live launched · Draft not launched · Closed past
            close date or closed by an admin.
          </p>
        </div>
      )}

      {actionError ? (
        <p className="regerror" role="alert">
          {actionError}
        </p>
      ) : null}

      {canManage && seasons[0] ? (
        <div className="card regsection signupclonebar">
          <div>
            <strong>Start next season</strong>
            <p className="regmeta">Clone a past season's registrations as drafts</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setCloneFrom(seasons[0] ?? null)}
          >
            Clone
          </button>
        </div>
      ) : null}

      <DetailDrawer
        orgId={orgId}
        seasonId={detailId}
        onClose={() => setDetailId(null)}
        onManage={(id) => router.push(`/orgs/${orgId}/registrations/${id}`)}
      />
      <CloneDrawer
        source={cloneFrom}
        orgId={orgId}
        onClose={() => setCloneFrom(null)}
        onCreated={(id) => {
          setCloneFrom(null);
          void queryClient.invalidateQueries({ queryKey: ["admin-org", orgId] });
          toast("Season cloned");
          router.push(`/orgs/${orgId}/registrations/${id}`);
        }}
      />
      <Modal
        open={Boolean(deleteTarget)}
        kicker="Registrations"
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : "Delete registration?"}
        onClose={() => setDeleteTarget(null)}
        footer={
          <div className="signupmodalacts">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                if (!deleteTarget) return;
                void registrationApi
                  .archiveSeason(orgId, deleteTarget.id, { expectedVersion: deleteTarget.version })
                  .then(() => {
                    toast("Season archived");
                    setDeleteTarget(null);
                    void queryClient.invalidateQueries({ queryKey: ["archived-seasons", orgId] });
                    void queryClient.invalidateQueries({ queryKey: ["admin-org", orgId] });
                    void queryClient.invalidateQueries({ queryKey: ["season", orgId] });
                  })
                  .catch(() => setActionError("Could not archive this season."));
              }}
            >
              Archive instead
            </button>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                if (!deleteTarget) return;
                void registrationApi
                  .deleteSeason(orgId, deleteTarget.id, { expectedVersion: deleteTarget.version })
                  .then(() => {
                    toast("Season deleted");
                    setDeleteTarget(null);
                    void queryClient.invalidateQueries({ queryKey: ["archived-seasons", orgId] });
                    void queryClient.invalidateQueries({ queryKey: ["admin-org", orgId] });
                    void queryClient.invalidateQueries({ queryKey: ["season", orgId] });
                  })
                  .catch(() =>
                    setActionError(
                      "This registration could not be deleted. Archive it instead to keep the records.",
                    ),
                  );
              }}
            >
              Delete registration
            </button>
          </div>
        }
      >
        <p>
          {deleteTarget
            ? `This registration has ${deleteTarget.count} sign-ups. Deleting removes its setup, and families lose the public link. Archive it instead to keep the records.`
            : null}
        </p>
      </Modal>
      <CreateDrawer
        open={createOpen}
        orgId={orgId}
        seasons={seasons}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => {
          setCreateOpen(false);
          void queryClient.invalidateQueries({ queryKey: ["admin-org", orgId] });
          toast("Season saved");
          router.push(`/orgs/${orgId}/registrations/${id}`);
        }}
      />
    </div>
  );
}

export function HubState({
  icon,
  title,
  detail,
  action,
  tone,
}: {
  icon: string;
  title: string;
  detail: string;
  action?: ReactNode;
  tone?: "error";
}) {
  return (
    <div
      className={`regstate${tone === "error" ? " error" : ""}`}
      role={tone ? "alert" : undefined}
    >
      <span className="regstateicon" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <h2>{title}</h2>
      <p>{detail}</p>
      {action}
    </div>
  );
}

function FeeCell({ orgId, seasonId }: { orgId: string; seasonId: string }) {
  const fees = useQuery({
    queryKey: ["fees", orgId, seasonId],
    queryFn: () => registrationApi.fees(orgId, seasonId),
  });
  if (fees.isPending) return <span className="regmeta">…</span>;
  const hasFee = Boolean(fees.data?.fee);
  const label = !fees.data?.fee
    ? "No fee"
    : fees.data.fee.amountCents % 100 === 0
      ? `$${fees.data.fee.amountCents / 100}`
      : `$${(fees.data.fee.amountCents / 100).toFixed(2)}`;
  return (
    <>
      <span className="regfiginline">{label}</span>
      <span className="regfigstack">
        <strong>{label}</strong>
        {hasFee ? <span>fee</span> : null}
      </span>
    </>
  );
}

function DetailDrawer({
  orgId,
  seasonId,
  onClose,
  onManage,
}: {
  orgId: string;
  seasonId: string | null;
  onClose: () => void;
  onManage: (id: string) => void;
}) {
  const season = useQuery({
    queryKey: ["season", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => registrationApi.season(orgId, seasonId as string),
  });
  const fees = useQuery({
    queryKey: ["fees", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => registrationApi.fees(orgId, seasonId as string),
  });
  const waivers = useQuery({
    queryKey: ["waivers", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => registrationApi.waivers(orgId, seasonId as string),
  });
  const detail = season.data;
  const status = registrationStatus(detail?.registration ?? null);

  return (
    <Drawer
      open={Boolean(seasonId)}
      className="regdrawer"
      kicker="Registration details"
      title={detail?.name ?? "Registration"}
      sub={
        detail ? (
          <>
            <span className={`regstatus ${status.key}`}>{status.label}</span>
            {` · ${sportLabel(detail.sport)} · ${shortDate(detail.startDate)} – ${shortDate(detail.endDate)}`}
          </>
        ) : null
      }
      onClose={onClose}
      footer={
        seasonId ? (
          <button type="button" className="btn btn-blue" onClick={() => onManage(seasonId)}>
            Manage Registration
          </button>
        ) : null
      }
    >
      {season.isPending ? (
        <p>Loading details</p>
      ) : season.error ? (
        <ErrorState title="Couldn't load details" onRetry={() => void season.refetch()} />
      ) : detail ? (
        <DetailBody
          detail={detail}
          feeCents={fees.data?.fee?.amountCents ?? null}
          waiverCount={waivers.data?.waivers.length ?? 0}
        />
      ) : null}
    </Drawer>
  );
}

function DetailBody({
  detail,
  feeCents,
  waiverCount,
}: {
  detail: SeasonDetail;
  feeCents: number | null;
  waiverCount: number;
}) {
  return (
    <div className="regdetail">
      <div className="regstats">
        <div>
          <strong>{detail.registration?.registeredCount ?? 0}</strong>
          <span className="regstatlbl">sign-ups</span>
        </div>
        <div>
          <strong>{detail.divisions.length}</strong>
          <span className="regstatlbl">divisions</span>
        </div>
        <div>
          <strong>{waiverCount}</strong>
          <span className="regstatlbl">waivers</span>
        </div>
      </div>
      <h3>Season</h3>
      <dl>
        <div>
          <dt>Starts</dt>
          <dd>{shortDate(detail.startDate)}</dd>
        </div>
        <div>
          <dt>Ends</dt>
          <dd>{shortDate(detail.endDate)}</dd>
        </div>
        <div>
          <dt>Age as of</dt>
          <dd>{shortDate(detail.ageAsOf)}</dd>
        </div>
        <div>
          <dt>Fee</dt>
          <dd>
            {feeCents === null ? "No fee" : `$${(feeCents / 100).toFixed(feeCents % 100 ? 2 : 0)}`}
          </dd>
        </div>
      </dl>
      <h3>Divisions</h3>
      {detail.divisions.length === 0 ? (
        <p>No divisions yet.</p>
      ) : (
        <ul className="regdivlist">
          {detail.divisions.map((division) => (
            <li key={division.id}>
              <strong>{division.name}</strong>
              <span className="regsub">
                {division.placeLimit === null ? "No cap" : `Cap ${division.placeLimit}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CloneDrawer({
  source,
  orgId,
  onClose,
  onCreated,
}: {
  source: SeasonCard | null;
  orgId: string;
  onClose: () => void;
  onCreated: (seasonId: string) => void;
}) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [ageAsOf, setAgeAsOf] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      registrationApi.createSeason(
        orgId,
        seasonCreateBody({
          id: newId(),
          name,
          sport: source?.sport ?? "tackle_football",
          startDate,
          endDate,
          ageAsOf: ageAsOf || startDate,
          copyFromSeasonId: source?.id ?? null,
          copyTeams: true,
        }),
      ),
    onSuccess: (season) => onCreated(season.id),
    onError: (err) => {
      const mapped = mapSetupFailure(err);
      if (mapped.kind === "validation") setError("Check the season fields and try again.");
      else if (mapped.kind === "conflict") setError("Someone else changed this season. Reload.");
      else setError("Could not clone the season. Try again.");
    },
  });

  return (
    <Drawer
      open={Boolean(source)}
      className="regdrawer"
      kicker="Registrations hub"
      title={source ? `Clone ${source.name}` : "Clone season"}
      sub="Creates a new season from this one, including divisions."
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={!name.trim() || !startDate || !endDate || create.isPending}
          onClick={() => {
            setError(null);
            create.mutate();
          }}
        >
          Clone season
        </button>
      }
    >
      <label className="regfield">
        New season name
        <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="regfield">
        Start date
        <input
          className="input"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
      </label>
      <label className="regfield">
        End date
        <input
          className="input"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
      </label>
      <label className="regfield">
        Age as of
        <input
          className="input"
          type="date"
          value={ageAsOf}
          onChange={(event) => setAgeAsOf(event.target.value)}
        />
      </label>
      {error ? (
        <p className="regerror" role="alert">
          {error}
        </p>
      ) : null}
    </Drawer>
  );
}

function CreateDrawer({
  open,
  orgId,
  seasons,
  onClose,
  onCreated,
}: {
  open: boolean;
  orgId: string;
  seasons: SeasonCard[];
  onClose: () => void;
  onCreated: (seasonId: string) => void;
}) {
  const [mode, setMode] = useState<"pick" | "create">(seasons.length > 0 ? "pick" : "create");
  const [pickId, setPickId] = useState(seasons[0]?.id ?? "");
  const [name, setName] = useState("");
  const [sport, setSport] = useState<Sport>("tackle_football");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [ageAsOf, setAgeAsOf] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () =>
      registrationApi.createSeason(
        orgId,
        seasonCreateBody({
          id: newId(),
          name,
          sport,
          startDate,
          endDate,
          ageAsOf: ageAsOf || startDate,
          copyFromSeasonId: null,
          copyTeams: false,
        }),
      ),
    onSuccess: (season) => onCreated(season.id),
    onError: (err) => {
      const mapped = mapSetupFailure(err);
      if (mapped.kind === "validation") setError("Check the season fields and try again.");
      else if (mapped.kind === "conflict") setError("Someone else changed this season. Reload.");
      else setError("Could not save the season. Try again.");
    },
  });

  return (
    <Drawer
      open={open}
      className="regdrawer"
      kicker="Registrations hub"
      title="New Registration"
      sub="Pick a season or create one, then open the step-by-step setup."
      onClose={onClose}
      closeLabel="Cancel"
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={
            mode === "pick" ? !pickId : !name.trim() || !startDate || !endDate || create.isPending
          }
          onClick={() => {
            setError(null);
            if (mode === "pick") onCreated(pickId);
            else create.mutate();
          }}
        >
          Start Setup
          <Icon name="chevron" size={16} />
        </button>
      }
    >
      <fieldset className="regtypes">
        <legend>Season</legend>
        <label className={mode === "pick" ? "on" : ""}>
          <input
            type="radio"
            name="season-mode"
            checked={mode === "pick"}
            disabled={seasons.length === 0}
            onChange={() => setMode("pick")}
          />
          <span>
            <strong>Use an existing season</strong>
            <em>Open setup for a season already on this club</em>
          </span>
        </label>
        <label className={mode === "create" ? "on" : ""}>
          <input
            type="radio"
            name="season-mode"
            checked={mode === "create"}
            onChange={() => setMode("create")}
          />
          <span>
            <strong>Create a season</strong>
            <em>Name, sport and dates</em>
          </span>
        </label>
      </fieldset>
      {mode === "pick" ? (
        <label className="regfield">
          Season
          <select
            className="input"
            value={pickId}
            onChange={(event) => setPickId(event.target.value)}
          >
            {seasons.map((season) => (
              <option key={season.id} value={season.id}>
                {season.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label className="regfield">
            Registration name
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="regfield">
            Sport
            <select
              className="input"
              value={sport}
              onChange={(event) => setSport(event.target.value as Sport)}
            >
              {SPORTS.map((item) => (
                <option key={item} value={item}>
                  {sportLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="regfield">
            Start date
            <input
              className="input"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label className="regfield">
            End date
            <input
              className="input"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
          <label className="regfield">
            Age as of
            <input
              className="input"
              type="date"
              value={ageAsOf}
              onChange={(event) => setAgeAsOf(event.target.value)}
            />
          </label>
        </>
      )}
      {error ? (
        <p className="regerror" role="alert">
          {error}
        </p>
      ) : null}
    </Drawer>
  );
}
