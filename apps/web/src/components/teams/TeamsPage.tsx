"use client";

import { schoolGradeLabel } from "@sm/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  addPlayersToTeam,
  archiveTeam,
  createTeam,
  deleteTeam,
  fetchDivisionRoster,
  fetchRegistrationDetail,
  fetchRegistrationPayment,
  fetchRegistrationWaivers,
  fetchRoles,
  fetchSeasonDetail,
  fetchSeasonRegistrations,
  fetchTeamSchedule,
  restoreTeam,
  setRegistrationTeam,
  updateTeam,
} from "@/lib/teams-api";
import {
  activeTeamCount,
  divisionChips,
  divisionLine,
  filterTeamRows,
  filterUnassigned,
  findTeam,
  mapTeamsFailure,
  teamInitials,
  teamRows,
  unassignedRows,
} from "@/lib/teams-view";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import { useToast } from "@/ui/Toast";
import {
  AddPlayerDrawer,
  ConfirmDialog,
  momLine,
  PlacementDrawer,
  PlayerDrawer,
  staffLine,
  TeamFormDrawer,
  TeamRosterDrawer,
} from "./TeamPanels";
import "./teams.css";

type ViewTab = "teams" | "signups";
type DivisionFilter = string | "all" | "unassigned";

export function TeamsPage({
  orgId,
  orgName,
  seasonId,
  seasonName,
}: {
  orgId: string;
  orgName: string;
  seasonId: string | null;
  seasonName: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [view, setView] = useState<ViewTab>("teams");
  const [query, setQuery] = useState("");
  const [divisionId, setDivisionId] = useState<DivisionFilter>("all");
  const [menuTeamId, setMenuTeamId] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: "create" | "edit"; teamId: string | null } | null>(null);
  const [teamDrawerId, setTeamDrawerId] = useState<string | null>(null);
  const [teamTab, setTeamTab] = useState<"roster" | "staff" | "schedule">("roster");
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [moveTeamId, setMoveTeamId] = useState("");
  const [placeTeamId, setPlaceTeamId] = useState("");
  const [confirm, setConfirm] = useState<null | {
    kind: "archive" | "restore" | "delete";
    teamId: string;
  }>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const season = useQuery({
    queryKey: ["season", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchSeasonDetail(orgId, seasonId as string),
  });
  const registrations = useQuery({
    queryKey: ["registrations", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchSeasonRegistrations(orgId, seasonId as string),
  });
  const roles = useQuery({
    queryKey: ["roles"],
    queryFn: fetchRoles,
  });

  const selected = season.data && teamDrawerId ? findTeam(season.data, teamDrawerId) : null;
  const roster = useQuery({
    queryKey: ["roster", orgId, seasonId, selected?.division.id],
    enabled: Boolean(seasonId && selected),
    queryFn: () => fetchDivisionRoster(orgId, seasonId as string, selected?.division.id as string),
  });
  const schedule = useQuery({
    queryKey: ["team-schedule", orgId, seasonId, teamDrawerId],
    enabled: Boolean(seasonId && teamDrawerId),
    queryFn: () => fetchTeamSchedule(orgId, seasonId as string, teamDrawerId as string),
  });
  const openRegistrationId = playerId ?? placeId;
  const detail = useQuery({
    queryKey: ["registration", orgId, seasonId, openRegistrationId],
    enabled: Boolean(seasonId && openRegistrationId),
    queryFn: () => fetchRegistrationDetail(orgId, seasonId as string, openRegistrationId as string),
  });
  const payment = useQuery({
    queryKey: ["payment", orgId, seasonId, playerId],
    enabled: Boolean(seasonId && playerId),
    queryFn: () => fetchRegistrationPayment(orgId, seasonId as string, playerId as string),
  });
  const waivers = useQuery({
    queryKey: ["waivers", orgId, seasonId, playerId],
    enabled: Boolean(seasonId && playerId),
    queryFn: () => fetchRegistrationWaivers(orgId, seasonId as string, playerId as string),
  });

  const loadError = season.error ?? registrations.error;
  const mapped = loadError ? mapTeamsFailure(loadError) : null;

  useEffect(() => {
    if (mapped === "sign-in") router.replace("/sign-in");
    if (mapped === "denied") {
      queryClient.clear();
      router.replace("/denied");
    }
  }, [mapped, queryClient, router]);

  useEffect(() => {
    if (detail.data) {
      setMoveTeamId(detail.data.team?.id ?? "");
      setPlaceTeamId(detail.data.teamChoices[0]?.id ?? "");
    }
  }, [detail.data]);

  const rows = season.data ? teamRows(season.data) : [];
  const visibleTeams = filterTeamRows({
    rows,
    query,
    divisionId,
    registrations: registrations.data ?? null,
    showArchived: true,
  });
  const unassigned = registrations.data ? unassignedRows(registrations.data) : [];
  const visibleUnassigned = registrations.data
    ? filterUnassigned({
        rows: unassigned,
        query,
        divisionId,
        divisions: registrations.data.divisions,
      })
    : [];
  const chips = season.data ? divisionChips(season.data) : [];
  const noTeamTotal = registrations.data?.noTeamTotal ?? 0;
  const roleList = roles.data?.roles ?? [];

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["season", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["registrations", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["roster", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["registration", orgId, seasonId] }),
    ]);
  };

  const writeError = (error: unknown) => {
    const kind = mapTeamsFailure(error);
    if (kind === "conflict") return "Someone else changed this. Reload and try again.";
    if (kind === "denied") return "You can't open this player.";
    if (kind === "sign-in") return "Sign in again.";
    return "The request failed. Try again.";
  };

  const saveTeam = useMutation({
    mutationFn: async (input: { name: string; divisionId: string }) => {
      if (!seasonId || !season.data) throw new Error("missing season");
      if (form?.mode === "create") {
        return createTeam(orgId, seasonId, input.divisionId, {
          id: crypto.randomUUID(),
          name: input.name,
        });
      }
      const current = form?.teamId ? findTeam(season.data, form.teamId) : null;
      if (!current) throw new Error("missing team");
      return updateTeam(orgId, seasonId, current.team.id, {
        expectedVersion: current.team.version,
        name: input.name,
        divisionId: input.divisionId,
      });
    },
    onSuccess: async () => {
      setForm(null);
      setFormError(null);
      toast("Team saved");
      await refresh();
    },
    onError: (error) => setFormError(writeError(error)),
  });

  const runTeamAction = useMutation({
    mutationFn: async () => {
      if (!seasonId || !season.data || !confirm) throw new Error("missing team");
      const current = findTeam(season.data, confirm.teamId);
      if (!current) throw new Error("missing team");
      if (confirm.kind === "archive") {
        return archiveTeam(orgId, seasonId, current.team.id, current.team.version);
      }
      if (confirm.kind === "restore") {
        return restoreTeam(orgId, seasonId, current.team.id, current.team.version);
      }
      return deleteTeam(orgId, seasonId, current.team.id, current.team.version);
    },
    onSuccess: async () => {
      setConfirm(null);
      setTeamDrawerId(null);
      toast("Team updated");
      await refresh();
    },
    onError: (error) => setActionError(writeError(error)),
  });

  const assignTeam = useMutation({
    mutationFn: async (input: {
      registrationId: string;
      teamId: string | null;
      version: number;
    }) => {
      if (!seasonId) throw new Error("missing season");
      return setRegistrationTeam(orgId, seasonId, input.registrationId, {
        expectedVersion: input.version,
        teamId: input.teamId,
      });
    },
    onSuccess: async () => {
      setPlaceId(null);
      setPlayerId(null);
      toast("Team updated");
      await refresh();
    },
    onError: (error) => setActionError(writeError(error)),
  });

  const addPlayers = useMutation({
    mutationFn: async (items: { registrationId: string; expectedVersion: number }[]) => {
      if (!seasonId || !teamDrawerId) throw new Error("missing team");
      return addPlayersToTeam(orgId, seasonId, teamDrawerId, { items });
    },
    onSuccess: async () => {
      setAddOpen(false);
      toast("Players added");
      await refresh();
    },
    onError: (error) => setActionError(writeError(error)),
  });

  const formTeam =
    form?.teamId && season.data ? (findTeam(season.data, form.teamId)?.team ?? null) : null;
  const formDivisionId =
    formTeam?.divisionId ??
    season.data?.divisions.find((division) => division.can.addTeam)?.id ??
    season.data?.divisions[0]?.id ??
    "";

  const kicker = seasonName ? `${orgName} · ${seasonName}` : orgName;
  const subtitle = season.data
    ? `${activeTeamCount(season.data)} teams across ${season.data.divisions.length} divisions · place registered athletes and manage staff`
    : "Place registered athletes and manage staff";

  const confirmCopy = useMemo(() => {
    if (!confirm || !season.data) return null;
    const current = findTeam(season.data, confirm.teamId);
    const name = current?.team.name ?? "this team";
    if (confirm.kind === "archive") {
      return {
        title: "Archive team",
        detail: `Archive ${name}? You can restore it later.`,
        label: "Archive",
      };
    }
    if (confirm.kind === "restore") {
      return { title: "Restore team", detail: `Restore ${name}?`, label: "Restore" };
    }
    return {
      title: "Delete team",
      detail: `Delete ${name}? This cannot be undone.`,
      label: "Delete",
    };
  }, [confirm, season.data]);

  if (!seasonId) {
    return (
      <div className="teams-page">
        <AdminPageHead
          kicker={orgName}
          title="Teams & Rosters"
          sub="Create a season before adding teams."
        />
        <div className="card">
          <div className="portalstate">
            <h2>No season yet</h2>
            <p>Create a season, then place athletes on teams.</p>
          </div>
        </div>
      </div>
    );
  }

  if (season.isPending || registrations.isPending) {
    return (
      <div className="teams-page">
        <AdminPageHead kicker={kicker} title="Teams & Rosters" sub={subtitle} />
        <div className="card teams-skel" role="status" aria-label="Loading teams">
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  if (mapped === "error" || mapped === "conflict") {
    return (
      <div className="teams-page">
        <AdminPageHead kicker={kicker} title="Teams & Rosters" />
        <div className="card">
          <div className="portalstate" role="alert">
            <span className="portalstateicon" aria-hidden="true">
              <Icon name="info" size={20} />
            </span>
            <h2>Couldn't load teams</h2>
            <p>Check your connection and try again.</p>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                void season.refetch();
                void registrations.refetch();
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!season.data) return null;

  return (
    <div className="teams-page">
      <AdminPageHead
        kicker={kicker}
        title="Teams & Rosters"
        sub={subtitle}
        actions={
          <div className="teams-actions">
            <label className="teams-search">
              <span className="teams-searchicon" aria-hidden="true">
                <Icon name="search" size={16} />
              </span>
              <span className="sr-only">Search teams, coaches, athletes</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search teams, coaches, athletes…"
              />
            </label>
            <button type="button" className="btn btn-ghost" onClick={() => setView("signups")}>
              Sign-Ups ({noTeamTotal})
            </button>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                setFormError(null);
                setForm({ mode: "create", teamId: null });
              }}
            >
              <Icon name="plus" size={16} /> Create Team
            </button>
          </div>
        }
      />

      <div className="teams-tabs" role="tablist" aria-label="Teams views">
        <button
          type="button"
          role="tab"
          aria-selected={view === "teams"}
          className={view === "teams" ? "on" : undefined}
          onClick={() => setView("teams")}
        >
          Teams · {activeTeamCount(season.data)}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "signups"}
          className={view === "signups" ? "on" : undefined}
          onClick={() => setView("signups")}
        >
          Sign-Ups · {noTeamTotal}
        </button>
      </div>

      <div className="teams-chips">
        <button
          type="button"
          className={divisionId === "all" ? "on" : undefined}
          onClick={() => setDivisionId("all")}
        >
          All Divisions · {activeTeamCount(season.data)}
        </button>
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className={divisionId === chip.id ? "on" : undefined}
            onClick={() => setDivisionId(chip.id)}
          >
            {chip.name} · {chip.teamCount}
          </button>
        ))}
        <button
          type="button"
          className={`teams-chip-warn${divisionId === "unassigned" ? " on" : ""}`}
          onClick={() => {
            setDivisionId("unassigned");
            setView("signups");
          }}
        >
          Unassigned · {noTeamTotal}
        </button>
        <label>
          <span className="sr-only">Division</span>
          <select
            value={divisionId}
            onChange={(event) => setDivisionId(event.target.value as DivisionFilter)}
          >
            <option value="all">All Divisions</option>
            {chips.map((chip) => (
              <option key={chip.id} value={chip.id}>
                {chip.name}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>
        </label>
      </div>

      {noTeamTotal > 0 ? (
        <div className="teams-banner">
          <p>
            {noTeamTotal} sign-up{noTeamTotal === 1 ? "" : "s"} awaiting team placement after
            evaluations
          </p>
          <button type="button" className="teams-bannerlink" onClick={() => setView("signups")}>
            Place athletes →
          </button>
        </div>
      ) : null}

      {actionError ? <p className="teams-error">{actionError}</p> : null}

      {view === "teams" ? (
        season.data.teamCount === 0 && rows.every((row) => row.archived) ? (
          <div className="card">
            <div className="portalstate">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="teams" size={20} />
              </span>
              <h2>No teams for {season.data.name} yet</h2>
              <p>Create teams, then place athletes after evaluations.</p>
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => setForm({ mode: "create", teamId: null })}
              >
                Create Team
              </button>
            </div>
          </div>
        ) : visibleTeams.length === 0 ? (
          <div className="card">
            <div className="portalstate">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="search" size={20} />
              </span>
              <h2>No teams match “{query || "this filter"}”</h2>
              <p>Check the spelling or clear the search.</p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setQuery("");
                  setDivisionId("all");
                }}
              >
                Clear search
              </button>
            </div>
          </div>
        ) : (
          <div className="card teams-tablecard">
            <table className="teams-table">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Roster fill</th>
                  <th>Coaching staff</th>
                  <th>Team Mom</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleTeams.map((row) => {
                  const found = findTeam(season.data, row.id);
                  if (!found) return null;
                  const count = row.playerCount ?? 0;
                  const maxCount = Math.max(
                    1,
                    ...visibleTeams.map((item) => item.playerCount ?? 0),
                  );
                  const mom = momLine(found.team, roleList);
                  return (
                    <tr key={row.id} className="teams-row">
                      <td>
                        <div className="teams-teamcell">
                          <span className="teams-mark">{teamInitials(row.name)}</span>
                          <span>
                            <strong>{row.name}</strong>
                            <div className="teams-sub">
                              {row.divisionName}
                              {row.archived ? " · Archived" : ""}
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="teams-fill">
                          <div className="teams-fillbar" aria-hidden="true">
                            <span style={{ width: `${Math.round((count / maxCount) * 100)}%` }} />
                          </div>
                          <span>
                            {row.playerCount === null ? "—" : `${row.playerCount} on roster`}
                          </span>
                        </div>
                      </td>
                      <td>{staffLine(found.team, roleList)}</td>
                      <td className={mom === "Open" ? "teams-open" : undefined}>{mom}</td>
                      <td>
                        <div className="teams-rowactions">
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => {
                              setTeamTab("roster");
                              setTeamDrawerId(row.id);
                            }}
                          >
                            View Roster
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost teams-more"
                            aria-label={`Team actions for ${row.name}`}
                            onClick={() =>
                              setMenuTeamId((current) => (current === row.id ? null : row.id))
                            }
                          >
                            •••
                          </button>
                          {menuTeamId === row.id ? (
                            <div className="teams-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuTeamId(null);
                                  setTeamTab("roster");
                                  setTeamDrawerId(row.id);
                                }}
                              >
                                View roster
                              </button>
                              {row.can.edit ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuTeamId(null);
                                    setFormError(null);
                                    setForm({ mode: "edit", teamId: row.id });
                                  }}
                                >
                                  Edit team
                                </button>
                              ) : null}
                              <Link
                                href={`/orgs/${orgId}/coaches`}
                                onClick={() => setMenuTeamId(null)}
                              >
                                Manage staff
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuTeamId(null);
                                  setTeamTab("schedule");
                                  setTeamDrawerId(row.id);
                                }}
                              >
                                View schedule
                              </button>
                              {row.can.archive ? (
                                <button
                                  type="button"
                                  className="danger"
                                  onClick={() => {
                                    setMenuTeamId(null);
                                    setConfirm({ kind: "archive", teamId: row.id });
                                  }}
                                >
                                  Archive team…
                                </button>
                              ) : null}
                              {row.can.restore ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuTeamId(null);
                                    setConfirm({ kind: "restore", teamId: row.id });
                                  }}
                                >
                                  Restore team
                                </button>
                              ) : null}
                              {row.can.delete ? (
                                <button
                                  type="button"
                                  className="danger"
                                  onClick={() => {
                                    setMenuTeamId(null);
                                    setConfirm({ kind: "delete", teamId: row.id });
                                  }}
                                >
                                  Delete team…
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="teams-tablefoot">
              <span>
                {activeTeamCount(season.data)} team
                {activeTeamCount(season.data) === 1 ? "" : "s"}
              </span>
              <span>Roster edits, staff changes, and schedules are in each team’s ••• menu.</span>
            </div>
          </div>
        )
      ) : visibleUnassigned.length === 0 ? (
        <div className="card">
          <div className="portalstate">
            <h2>{query ? `No sign-ups match “${query}”` : "No sign-ups waiting for a team"}</h2>
            <p>Players without a team appear here.</p>
          </div>
        </div>
      ) : (
        <div className="teams-signups">
          {visibleUnassigned.map((row) => (
            <button
              key={row.id}
              type="button"
              className={`teams-signup${placeId === row.id ? " on" : ""}`}
              onClick={() => {
                setActionError(null);
                setPlaceId(row.id);
              }}
            >
              <span className="teams-teamcell">
                <span className="teams-mark">
                  {teamInitials(`${row.child.firstName} ${row.child.lastName}`)}
                </span>
                <span>
                  <strong>
                    {row.child.firstName} {row.child.lastName}
                  </strong>
                  <div className="teams-sub">{schoolGradeLabel(row.grade)}</div>
                </span>
              </span>
              <span className="pill">Unassigned</span>
            </button>
          ))}
        </div>
      )}

      {form ? (
        <TeamFormDrawer
          key={`${form.mode}-${form.teamId ?? "new"}`}
          open
          mode={form.mode}
          season={season.data}
          team={formTeam}
          divisionId={formDivisionId}
          busy={saveTeam.isPending}
          error={formError}
          onClose={() => setForm(null)}
          onSave={(input) => saveTeam.mutate(input)}
        />
      ) : null}

      {selected ? (
        <TeamRosterDrawer
          open
          orgId={orgId}
          season={season.data}
          team={selected.team}
          divisionName={divisionLine(selected.division)}
          roster={roster.data}
          schedule={schedule.data}
          roles={roleList}
          tab={teamTab}
          loading={roster.isPending || (teamTab === "schedule" && schedule.isPending)}
          error={roster.error || schedule.error ? writeError(roster.error ?? schedule.error) : null}
          onTab={setTeamTab}
          onClose={() => setTeamDrawerId(null)}
          onRetry={() => {
            void roster.refetch();
            void schedule.refetch();
          }}
          onAddPlayer={() => {
            setActionError(null);
            setAddOpen(true);
          }}
          onOpenPlayer={(registrationId) => {
            setActionError(null);
            setPlayerId(registrationId);
          }}
          onMovePlayer={(registrationId) => {
            setActionError(null);
            setPlayerId(registrationId);
          }}
        />
      ) : null}

      {addOpen && selected ? (
        <AddPlayerDrawer
          key={selected.team.id}
          open
          roster={roster.data}
          teamId={selected.team.id}
          busy={addPlayers.isPending}
          error={actionError}
          onClose={() => setAddOpen(false)}
          onAdd={(items) => addPlayers.mutate(items)}
        />
      ) : null}

      <PlayerDrawer
        open={Boolean(playerId)}
        orgId={orgId}
        detail={detail.data}
        payment={payment.data}
        waivers={waivers.data}
        sport={season.data.sport}
        loading={detail.isPending}
        error={detail.error ? writeError(detail.error) : actionError}
        busy={assignTeam.isPending}
        moveTeamId={moveTeamId}
        onMoveTeamId={setMoveTeamId}
        onClose={() => setPlayerId(null)}
        onRetry={() => setPlayerId(null)}
        onSaveTeam={() => {
          if (!detail.data) return;
          assignTeam.mutate({
            registrationId: detail.data.id,
            teamId: moveTeamId || null,
            version: detail.data.version,
          });
        }}
      />

      <PlacementDrawer
        open={Boolean(placeId)}
        detail={detail.data}
        loading={detail.isPending}
        error={detail.error ? writeError(detail.error) : actionError}
        busy={assignTeam.isPending}
        teamId={placeTeamId}
        onTeamId={setPlaceTeamId}
        onClose={() => setPlaceId(null)}
        onRetry={() => {
          void detail.refetch();
        }}
        onAssign={() => {
          if (!detail.data || !placeTeamId) return;
          assignTeam.mutate({
            registrationId: detail.data.id,
            teamId: placeTeamId,
            version: detail.data.version,
          });
        }}
        onOpenProfile={() => {
          if (!placeId) return;
          setPlayerId(placeId);
        }}
      />

      {confirmCopy ? (
        <ConfirmDialog
          open
          title={confirmCopy.title}
          detail={confirmCopy.detail}
          confirmLabel={confirmCopy.label}
          busy={runTeamAction.isPending}
          onClose={() => setConfirm(null)}
          onConfirm={() => runTeamAction.mutate()}
        />
      ) : null}
    </div>
  );
}
