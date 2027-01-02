"use client";

import type {
  DivisionRoster,
  RegistrationDetail,
  RegistrationPayment,
  RoleDefinition,
  SeasonDetail,
  Team,
  TeamSchedule,
} from "@sm/contracts";
import { SPORT_LABELS, schoolGradeLabel } from "@sm/domain";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  coachingStaffLabel,
  formatPhone,
  headCoachName,
  paymentLabel,
  teamInitials,
  teamMomName,
  waiverSummary,
} from "@/lib/teams-view";
import { Drawer } from "@/ui/Drawer";
import { Modal } from "@/ui/Modal";

export function ConfirmDialog({
  open,
  title,
  detail,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  detail: string;
  confirmLabel: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="teams-confirm">
        <p>{detail}</p>
        <div className="teams-confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-blue" disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function TeamFormDrawer({
  open,
  mode,
  season,
  team,
  divisionId,
  busy,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  mode: "create" | "edit";
  season: SeasonDetail;
  team: Team | null;
  divisionId: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: { name: string; divisionId: string }) => void;
}) {
  const [name, setName] = useState(team?.name ?? "");
  const [division, setDivision] = useState(divisionId);
  const divisions = season.divisions.filter((item) =>
    mode === "create" ? item.can.addTeam : true,
  );

  return (
    <Drawer
      open={open}
      kicker={mode === "create" ? "New team" : "Edit team"}
      title={mode === "create" ? "Create Team" : (team?.name ?? "Edit Team")}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={busy || name.trim().length === 0 || !division}
          onClick={() => onSave({ name: name.trim(), divisionId: division })}
        >
          Save
        </button>
      }
    >
      {error ? <p className="teams-error">{error}</p> : null}
      <div className="teams-field">
        <label htmlFor="team-name">Team name</label>
        <input
          id="team-name"
          className="input"
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="teams-field">
        <label htmlFor="team-division">Division</label>
        <select
          id="team-division"
          className="input"
          value={division}
          onChange={(event) => setDivision(event.target.value)}
        >
          {divisions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
    </Drawer>
  );
}

export function TeamRosterDrawer({
  open,
  orgId,
  season,
  team,
  divisionName,
  roster,
  schedule,
  roles,
  tab,
  loading,
  error,
  onTab,
  onClose,
  onRetry,
  onAddPlayer,
  onOpenPlayer,
  onMovePlayer,
}: {
  open: boolean;
  orgId: string;
  season: SeasonDetail;
  team: Team;
  divisionName: string;
  roster: DivisionRoster | undefined;
  schedule: TeamSchedule | undefined;
  roles: readonly RoleDefinition[];
  tab: "roster" | "staff" | "schedule";
  loading: boolean;
  error: string | null;
  onTab: (tab: "roster" | "staff" | "schedule") => void;
  onClose: () => void;
  onRetry: () => void;
  onAddPlayer: () => void;
  onOpenPlayer: (registrationId: string) => void;
  onMovePlayer: (registrationId: string) => void;
}) {
  const players = (roster?.players ?? []).filter((player) => player.teamId === team.id);
  const coach = headCoachName(team.staff);
  return (
    <Drawer
      open={open}
      kicker={`Team roster · ${divisionName}`}
      title={team.name}
      sub={
        <>
          {coach ? `Head coach ${coach}` : "No head coach yet"}
          {team.playerCount !== null ? ` · ${team.playerCount} on roster` : ""}
        </>
      }
      onClose={onClose}
      footer={
        tab === "staff" ? (
          <Link href={`/orgs/${orgId}/coaches`} className="btn btn-blue">
            Open Coaches & Compliance
          </Link>
        ) : tab === "schedule" ? (
          <Link href={`/orgs/${orgId}/schedules`} className="btn btn-blue">
            Open Full Schedule
          </Link>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={onAddPlayer}>
              Add Player
            </button>
            <button type="button" className="btn btn-blue" onClick={() => onTab("roster")}>
              Open full roster
            </button>
          </>
        )
      }
    >
      <div className="teams-drawer-tabs" role="tablist" aria-label="Team">
        {(["roster", "staff", "schedule"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={tab === item ? "on" : undefined}
            onClick={() => onTab(item)}
          >
            {item === "roster" ? "Roster" : item === "staff" ? "Staff" : "Schedule"}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="teams-skel" role="status" aria-label="Loading team">
          <span />
          <span />
          <span />
        </div>
      ) : null}
      {error ? (
        <div>
          <p className="teams-error">{error}</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}
      {!loading && !error && tab === "roster" ? (
        <div>
          <div className="teams-rosterfill">
            <span className="teams-sub">Roster fill</span>
            <strong>
              {players.length} player{players.length === 1 ? "" : "s"}
            </strong>
            <div className="teams-fillbar" aria-hidden="true">
              <span style={{ width: players.length === 0 ? "0%" : "100%" }} />
            </div>
          </div>
          {players.length === 0 ? <p>No players on this team yet.</p> : null}
          {players.map((player) => (
            <div key={player.registrationId} className="teams-staffrow">
              <button
                type="button"
                className="teams-player"
                onClick={() => onOpenPlayer(player.registrationId)}
              >
                <span className="teams-mark">
                  {teamInitials(`${player.child.firstName} ${player.child.lastName}`)}
                </span>
                <span>
                  <strong>
                    {player.child.firstName} {player.child.lastName}
                  </strong>
                  <div className="teams-sub">
                    {schoolGradeLabel(player.grade)} · Age {player.ageOnAsOf}
                  </div>
                </span>
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onMovePlayer(player.registrationId)}
              >
                Move
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {!loading && !error && tab === "staff" ? (
        <div>
          {(team.staff ?? []).length === 0 ? <p>No staff assigned yet.</p> : null}
          {(team.staff ?? []).map((entry) => {
            const role = roles.find((item) => item.key === entry.roleKey);
            const label =
              entry.kind === "member" ? `${entry.firstName} ${entry.lastName}` : entry.inviteeName;
            const position =
              entry.position && role?.positions
                ? role.positions[entry.position]
                : (role?.label ?? "");
            return (
              <div
                key={entry.kind === "member" ? entry.assignmentId : entry.inviteId}
                className="teams-staffrow"
              >
                <span>
                  <strong>{label}</strong>
                  <div className="teams-sub">{position}</div>
                </span>
              </div>
            );
          })}
          <p className="teams-sub">
            Staff assignment is on Coaches & Compliance.{" "}
            <Link href={`/orgs/${orgId}/coaches`}>Open Coaches & Compliance</Link>
          </p>
        </div>
      ) : null}
      {!loading && !error && tab === "schedule" ? (
        <div>
          {(schedule?.upcoming ?? []).length === 0 ? <p>No upcoming events.</p> : null}
          {(schedule?.upcoming ?? []).slice(0, 8).map((event) => (
            <div key={event.id} className="teams-event">
              <span>
                <strong>
                  {event.kind === "game" ? "Game" : "Practice"}
                  {event.opponent ? ` vs. ${event.opponent}` : ""}
                </strong>
                <div className="teams-sub">
                  {event.date} · {event.startTime} · {event.location}
                </div>
              </span>
            </div>
          ))}
          <p>
            <Link href={`/orgs/${orgId}/schedules`}>Open Full Schedule</Link>
            {" · "}
            <Link href={`/orgs/${orgId}/schedules`}>Add Event</Link>
          </p>
        </div>
      ) : null}
      <p className="sr-only">{season.name}</p>
    </Drawer>
  );
}

export function AddPlayerDrawer({
  open,
  roster,
  teamId,
  busy,
  error,
  onClose,
  onAdd,
}: {
  open: boolean;
  roster: DivisionRoster | undefined;
  teamId: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onAdd: (items: { registrationId: string; expectedVersion: number }[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const available = (roster?.players ?? []).filter((player) => player.teamId === null);
  return (
    <Drawer
      open={open}
      kicker="Add player"
      title="Unassigned players"
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={busy || picked.length === 0}
          onClick={() =>
            onAdd(
              available
                .filter((player) => picked.includes(player.registrationId))
                .map((player) => ({
                  registrationId: player.registrationId,
                  expectedVersion: player.version,
                })),
            )
          }
        >
          Add to team
        </button>
      }
    >
      {error ? <p className="teams-error">{error}</p> : null}
      {available.length === 0 ? <p>No unassigned players in this division.</p> : null}
      {available.map((player) => {
        const on = picked.includes(player.registrationId);
        return (
          <button
            key={player.registrationId}
            type="button"
            className={`teams-choice${on ? " on" : ""}`}
            onClick={() =>
              setPicked((current) =>
                on
                  ? current.filter((id) => id !== player.registrationId)
                  : [...current, player.registrationId],
              )
            }
          >
            <span>
              {player.child.firstName} {player.child.lastName}
              <div className="teams-sub">{schoolGradeLabel(player.grade)}</div>
            </span>
            <span>{on ? "Selected" : "Add"}</span>
          </button>
        );
      })}
      <p className="sr-only">{teamId}</p>
    </Drawer>
  );
}

export function PlayerDrawer({
  open,
  orgId,
  detail,
  payment,
  waivers,
  sport,
  loading,
  error,
  busy,
  moveTeamId,
  onMoveTeamId,
  onClose,
  onRetry,
  onSaveTeam,
}: {
  open: boolean;
  orgId: string;
  detail: RegistrationDetail | undefined;
  payment: RegistrationPayment | undefined;
  waivers:
    | { papers: { kind: string; answer: "signed" | "declined"; fileName: string }[] }
    | undefined;
  sport: SeasonDetail["sport"];
  loading: boolean;
  error: string | null;
  busy: boolean;
  moveTeamId: string;
  onMoveTeamId: (value: string) => void;
  onClose: () => void;
  onRetry: () => void;
  onSaveTeam: () => void;
}) {
  const title = detail ? `${detail.child.firstName} ${detail.child.lastName}` : "Player";
  return (
    <Drawer
      open={open}
      kicker={detail?.team ? `${detail.team.name} · Player` : "Sign-up · Player"}
      title={title}
      sub={
        detail ? (
          <>
            {detail.division?.name ?? "Needs a division"}
            {detail.team ? ` · ${detail.team.name}` : " · Unassigned"}
          </>
        ) : null
      }
      onClose={onClose}
      footer={
        detail?.can.setTeam ? (
          <button type="button" className="btn btn-blue" disabled={busy} onClick={onSaveTeam}>
            Save team
          </button>
        ) : null
      }
    >
      {loading ? (
        <div className="teams-skel" role="status" aria-label="Loading player">
          <span />
          <span />
          <span />
        </div>
      ) : null}
      {error ? (
        <div>
          <p className="teams-error">{error}</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            Back to roster
          </button>
        </div>
      ) : null}
      {detail && !loading ? (
        <>
          {detail.can.setTeam ? (
            <div className="teams-field">
              <label htmlFor="player-team">Team</label>
              <select
                id="player-team"
                className="input"
                value={moveTeamId}
                onChange={(event) => onMoveTeamId(event.target.value)}
              >
                <option value="">No team</option>
                {detail.teamChoices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name} · {choice.playerCount} on roster
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="card teams-family">
            <h3>Parent / guardian</h3>
            {detail.guardians.length === 0 ? <p>No guardian on file.</p> : null}
            {detail.guardians.map((guardian) => (
              <div key={guardian.id} className="teams-guardian">
                <span className="teams-mark">
                  {teamInitials(`${guardian.firstName} ${guardian.lastName}`)}
                </span>
                <span>
                  <strong>
                    {guardian.firstName} {guardian.lastName}
                  </strong>
                  <div className="teams-sub">
                    {formatPhone(guardian.phone)}
                    {guardian.email ? ` · ${guardian.email}` : ""}
                  </div>
                </span>
              </div>
            ))}
          </div>
          <h3>Athlete</h3>
          <dl className="teams-dl">
            <div>
              <dt>Grade</dt>
              <dd>{schoolGradeLabel(detail.grade)}</dd>
            </div>
            <div>
              <dt>Age</dt>
              <dd>{detail.child.ageOnAsOf}</dd>
            </div>
            <div>
              <dt>Sport</dt>
              <dd>{SPORT_LABELS[sport]}</dd>
            </div>
            <div>
              <dt>Division / team</dt>
              <dd>
                {detail.division?.name ?? "Needs a division"}
                {detail.team ? ` · ${detail.team.name}` : ""}
              </dd>
            </div>
          </dl>
          <h3>Waivers and payment</h3>
          <dl className="teams-dl">
            <div>
              <dt>Waivers</dt>
              <dd>{waiverSummary(waivers?.papers ?? [])}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{paymentLabel(payment?.status ?? null)}</dd>
            </div>
          </dl>
          {(waivers?.papers ?? []).length > 0 ? (
            <ul>
              {(waivers?.papers ?? []).map((paper) => (
                <li key={paper.kind}>
                  {paper.fileName}: {paper.answer === "signed" ? "Signed" : "Declined"}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      <p className="sr-only">{orgId}</p>
    </Drawer>
  );
}

export function PlacementDrawer({
  open,
  detail,
  loading,
  error,
  busy,
  teamId,
  onTeamId,
  onClose,
  onRetry,
  onAssign,
  onOpenProfile,
}: {
  open: boolean;
  detail: RegistrationDetail | undefined;
  loading: boolean;
  error: string | null;
  busy: boolean;
  teamId: string;
  onTeamId: (value: string) => void;
  onClose: () => void;
  onRetry: () => void;
  onAssign: () => void;
  onOpenProfile: () => void;
}) {
  const choices = detail?.teamChoices ?? [];
  const title = detail ? `${detail.child.firstName} ${detail.child.lastName}` : "Place athlete";
  const selected = useMemo(() => choices.find((choice) => choice.id === teamId), [choices, teamId]);
  return (
    <Drawer
      open={open}
      kicker="Sign-up · Player placement"
      title={title}
      sub={
        detail ? (
          <>
            {schoolGradeLabel(detail.grade)}
            {detail.division ? ` · ${detail.division.name}` : " · Needs a division"}
          </>
        ) : null
      }
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={busy || !teamId || !detail?.can.setTeam}
          onClick={onAssign}
        >
          Assign to Team
        </button>
      }
    >
      {loading ? (
        <div className="teams-skel" role="status" aria-label="Loading placement">
          <span />
          <span />
        </div>
      ) : null}
      {error ? (
        <div>
          <p className="teams-error">{error}</p>
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}
      {detail && !loading ? (
        <>
          <p className="pill">Unassigned</p>
          {detail.division ? (
            <div className="teams-field">
              <label htmlFor="place-team">Place on team</label>
              <select
                id="place-team"
                className="input"
                value={teamId}
                onChange={(event) => onTeamId(event.target.value)}
              >
                <option value="">Choose a team</option>
                {choices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name} · {choice.playerCount} on roster
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p>This sign-up needs a division before it can join a team.</p>
          )}
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={`teams-choice${teamId === choice.id ? " on" : ""}`}
              onClick={() => onTeamId(choice.id)}
            >
              <span>
                <strong>{choice.name}</strong>
                <div className="teams-sub">{choice.playerCount} on roster</div>
              </span>
            </button>
          ))}
          {selected ? <p className="teams-sub">Selected {selected.name}</p> : null}
          <p>
            <button type="button" className="btn btn-ghost" onClick={onOpenProfile}>
              Open Player Profile
            </button>
          </p>
        </>
      ) : null}
    </Drawer>
  );
}

export function staffLine(team: Team, roles: readonly RoleDefinition[]): string {
  return coachingStaffLabel(team.staff, roles);
}

export function momLine(team: Team, roles: readonly RoleDefinition[]): string {
  return teamMomName(team.staff, roles) ?? "Open";
}
