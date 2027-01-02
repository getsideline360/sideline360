"use client";

import type { RoleDefinition, StaffInviteRow, StaffPerson } from "@sm/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { PortalChrome } from "@/components/AppFrame";
import {
  fetchRoles,
  fetchSeasonDetail,
  fetchStaffPage,
  reshareStaffInvite,
  revokeStaffInvite,
} from "@/lib/staff-api";
import {
  filterInvites,
  filterPeople,
  initials,
  limitsLine,
  mapStaffFailure,
  personName,
  personRoleLine,
  personTeamLine,
  positionLabel,
  type RoleChip,
  roleByKey,
  roleChips,
  staffFailureMessage,
  teamsFromSeason,
  teamsFromStaff,
} from "@/lib/staff-view";
import { Icon } from "@/ui/icons";
import { Modal } from "@/ui/Modal";
import { AdminPageHead } from "@/ui/PageHead";
import { InviteDrawer } from "./InviteDrawer";
import { PersonDrawer } from "./PersonDrawer";
import "./staff.css";

export function CoachesPage({ portal }: { portal: PortalChrome }) {
  const queryClient = useQueryClient();
  const [chipId, setChipId] = useState("all");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [adultId, setAdultId] = useState<string | null>(null);
  const [reshare, setReshare] = useState<{ url: string; message: string } | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["roles"],
    queryFn: fetchRoles,
  });
  const staffQuery = useQuery({
    queryKey: ["staff", portal.orgId, portal.seasonId],
    queryFn: () => fetchStaffPage(portal.orgId, portal.seasonId),
  });
  const seasonQuery = useQuery({
    queryKey: ["season", portal.orgId, portal.seasonId],
    enabled: Boolean(portal.seasonId),
    queryFn: () => fetchSeasonDetail(portal.orgId, portal.seasonId as string),
  });

  const roles: RoleDefinition[] = rolesQuery.data?.roles ?? [];
  const chips = useMemo(() => roleChips(roles), [roles]);
  const chip: RoleChip = chips.find((item) => item.id === chipId) ??
    chips[0] ?? {
      id: "all",
      label: "All Roles",
      roleKey: null,
      position: null,
    };
  const teams = seasonQuery.data
    ? teamsFromSeason(seasonQuery.data)
    : staffQuery.data
      ? teamsFromStaff(staffQuery.data)
      : [];

  const people = staffQuery.data
    ? filterPeople(staffQuery.data.people, { chip, teamId, query, roles, teams })
    : [];
  const invites = staffQuery.data
    ? filterInvites(staffQuery.data.invites, {
        chip,
        teamId,
        query,
        seasonId: portal.seasonId,
        roles,
      })
    : [];

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["staff", portal.orgId] });
    void queryClient.invalidateQueries({ queryKey: ["season", portal.orgId] });
  }

  const loading = rolesQuery.isPending || staffQuery.isPending;
  const failed = rolesQuery.error ?? staffQuery.error;
  const empty =
    !loading &&
    !failed &&
    (staffQuery.data?.people.length ?? 0) === 0 &&
    (staffQuery.data?.invites.filter((invite) =>
      portal.seasonId ? !invite.team || invite.team.seasonId === portal.seasonId : true,
    ).length ?? 0) === 0;

  return (
    <>
      <AdminPageHead
        kicker={portal.seasonName ? `${portal.orgName} · ${portal.seasonName}` : portal.orgName}
        title="Coaches & Compliance"
        sub="Review coaches and staff for this season. Invite people, assign them to teams, and keep roles up to date."
        actions={
          <button
            type="button"
            className="btn btn-blue"
            onClick={() => setInviteOpen(true)}
            disabled={!staffQuery.data?.can.invite}
          >
            + Invite Coach
          </button>
        }
      />

      <div className="staffpage">
        {staffQuery.data && !loading && !failed && !empty ? (
          <div className="staffstats">
            <div className="staffstat">
              <div className="staffstatlabel">Coaches & staff</div>
              <div className="staffstatvalue">{staffQuery.data.people.length}</div>
              <p>On the staff list for this club</p>
            </div>
            <div className="staffstat">
              <div className="staffstatlabel">Open invites</div>
              <div className="staffstatvalue">
                {
                  staffQuery.data.invites.filter((invite) =>
                    portal.seasonId
                      ? !invite.team || invite.team.seasonId === portal.seasonId
                      : true,
                  ).length
                }
              </div>
              <p>Waiting for the person to accept</p>
            </div>
            <div className="staffstat">
              <div className="staffstatlabel">Assigned</div>
              <div className="staffstatvalue">
                {staffQuery.data.people.filter((person) => person.assignments.length > 0).length}
              </div>
              <p>On a team this season</p>
            </div>
            <div className="staffstat">
              <div className="staffstatlabel">No team</div>
              <div className="staffstatvalue">
                {staffQuery.data.people.filter((person) => person.assignments.length === 0).length}
              </div>
              <p>Staff with no team this season</p>
            </div>
          </div>
        ) : null}
        {staffQuery.data && !loading && !failed && !empty ? (
          <p className="stafflimits">{limitsLine(staffQuery.data)}</p>
        ) : null}

        {!loading && !failed && !empty ? (
          <div className="stafftoolbar">
            <div className="staffchips" role="tablist" aria-label="Role">
              {chips.map((item) => {
                const count = staffQuery.data
                  ? filterPeople(staffQuery.data.people, {
                      chip: item,
                      teamId: null,
                      query: "",
                      roles,
                      teams,
                    }).length +
                    filterInvites(staffQuery.data.invites, {
                      chip: item,
                      teamId: null,
                      query: "",
                      seasonId: portal.seasonId,
                      roles,
                    }).length
                  : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={item.id === chip.id ? "on" : undefined}
                    onClick={() => setChipId(item.id)}
                  >
                    {item.label}
                    {staffQuery.data ? ` · ${count}` : ""}
                  </button>
                );
              })}
            </div>
            <div className="stafffilters">
              <label>
                Team{" "}
                <select
                  value={teamId ?? ""}
                  onChange={(event) => setTeamId(event.target.value || null)}
                >
                  <option value="">All Teams</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
              <input
                className="staffsearch"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Select a coach to open their details"
                aria-label="Search staff"
              />
            </div>
          </div>
        ) : null}

        {actionError ? (
          <p className="staffbanner" role="alert">
            {actionError}
          </p>
        ) : null}

        <div className={loading || failed || empty ? "card" : "stafflistwrap"}>
          {loading ? (
            <div className="staffloading" role="status" aria-live="polite">
              <div className="staffskel" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
              <p>Loading coaches and compliance…</p>
            </div>
          ) : null}

          {failed ? (
            <div className="stafferror" role="alert">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="info" size={20} />
              </span>
              <h2>Couldn’t load Coaches & Compliance</h2>
              <p>
                {mapStaffFailure(failed) === "denied"
                  ? staffFailureMessage("denied")
                  : "Check your connection and try again. No staff list is shown until it loads."}
              </p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  void rolesQuery.refetch();
                  void staffQuery.refetch();
                  void seasonQuery.refetch();
                }}
              >
                Try again
              </button>
            </div>
          ) : null}

          {empty ? (
            <div className="staffempty">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="person" size={20} />
              </span>
              <h2>No coaches or staff yet</h2>
              <p>Invite a coach or staff member to get this season started.</p>
              <button type="button" className="btn btn-blue" onClick={() => setInviteOpen(true)}>
                + Invite coach
              </button>
            </div>
          ) : null}

          {!loading && !failed && !empty ? (
            <StaffList
              people={people}
              invites={invites}
              roles={roles}
              teams={teams}
              selectedId={adultId}
              onOpenPerson={setAdultId}
              onReshare={async (invite) => {
                setActionError(null);
                try {
                  const next = await reshareStaffInvite(invite.inviteId);
                  setReshare({ url: next.inviteUrl, message: next.shareMessage });
                  refresh();
                } catch (caught) {
                  setActionError(staffFailureMessage(mapStaffFailure(caught)));
                }
              }}
              onRevoke={setRevokeId}
            />
          ) : null}
        </div>
      </div>

      <InviteDrawer
        open={inviteOpen}
        orgId={portal.orgId}
        roles={roles}
        teams={teams}
        people={staffQuery.data?.people ?? []}
        invites={staffQuery.data?.invites ?? []}
        canInvite={staffQuery.data?.can.invite ?? false}
        onClose={() => setInviteOpen(false)}
        onInvited={refresh}
      />
      <PersonDrawer
        open={adultId !== null}
        orgId={portal.orgId}
        seasonId={portal.seasonId}
        adultId={adultId}
        roles={roles}
        teams={teams}
        onClose={() => setAdultId(null)}
        onChanged={refresh}
      />

      <Modal
        open={reshare !== null}
        title="Invite link"
        kicker="Resend invite"
        onClose={() => setReshare(null)}
        footer={
          <button type="button" className="btn btn-blue" onClick={() => setReshare(null)}>
            Done
          </button>
        }
      >
        {reshare ? (
          <div className="stafflinkbox">
            <label className="stafffield">
              Invite link
              <input className="input" readOnly value={reshare.url} />
            </label>
            <label className="stafffield">
              Share message
              <textarea className="input" readOnly rows={5} value={reshare.message} />
            </label>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={revokeId !== null}
        title="Revoke invite"
        onClose={() => setRevokeId(null)}
        footer={
          <div className="actions">
            <button type="button" className="btn btn-ghost" onClick={() => setRevokeId(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-blue"
              onClick={() => {
                if (!revokeId) return;
                void revokeStaffInvite(revokeId)
                  .then(() => {
                    setRevokeId(null);
                    refresh();
                  })
                  .catch((caught: unknown) => {
                    setActionError(staffFailureMessage(mapStaffFailure(caught)));
                    setRevokeId(null);
                  });
              }}
            >
              Revoke
            </button>
          </div>
        }
      >
        <p>Revoke this invite? The link will stop working.</p>
      </Modal>
    </>
  );
}

function StaffList({
  people,
  invites,
  roles,
  teams,
  selectedId,
  onOpenPerson,
  onReshare,
  onRevoke,
}: {
  people: StaffPerson[];
  invites: StaffInviteRow[];
  roles: RoleDefinition[];
  teams: ReturnType<typeof teamsFromSeason>;
  selectedId: string | null;
  onOpenPerson: (adultId: string) => void;
  onReshare: (invite: StaffInviteRow) => Promise<void>;
  onRevoke: (inviteId: string) => void;
}) {
  const noMatch = people.length === 0 && invites.length === 0;
  return (
    <div className="stafflist">
      <div className="stafflisthead">
        <span>Coach / staff · {people.length + invites.length}</span>
        <span>Click any row to open details in a panel on the right</span>
      </div>
      {noMatch ? <p className="staffnomatch">No coaches match these filters.</p> : null}
      {people.map((person) => {
        const name = personName(person);
        const team = personTeamLine(person, teams);
        const role = personRoleLine(person, roles);
        return (
          <button
            key={person.adultId}
            type="button"
            className={selectedId === person.adultId ? "staffrow on" : "staffrow"}
            onClick={() => onOpenPerson(person.adultId)}
          >
            <span className="staffperson">
              <span className="staffavatar" aria-hidden="true">
                {initials(name)}
              </span>
              <span>
                <span className="staffnameline">
                  <span className="staffname">{name}</span>
                  {role ? <span className="pill">{role}</span> : null}
                </span>
                <span className="staffmeta staffteaminline">
                  {team.team}
                  {team.division ? ` · ${team.division}` : ""}
                </span>
              </span>
            </span>
            <span className="staffteam">
              {person.assignments.length > 0 ? (
                <span className="staffteambadge">{initials(team.team)}</span>
              ) : null}
              <span>
                <span className="staffname">{team.team}</span>
                <span className="staffmeta">{team.division}</span>
              </span>
            </span>
            <span className="staffchevron" aria-hidden="true">
              ›
            </span>
          </button>
        );
      })}
      {invites.map((invite) => {
        const role = positionLabel(roleByKey(roles, invite.roleKey), invite.position);
        return (
          <div key={invite.inviteId} className="staffrow invite">
            <span className="staffperson">
              <span className="staffavatar" aria-hidden="true">
                {initials(invite.inviteeName)}
              </span>
              <span>
                <span className="staffnameline">
                  <span className="staffname">{invite.inviteeName}</span>
                  {role ? <span className="pill">{role}</span> : null}
                </span>
                <span className="staffmeta">Invite pending</span>
                <span className="staffmeta staffteaminline">{invite.team?.name ?? "No team"}</span>
              </span>
            </span>
            <span className="staffteam">
              <span className="staffteambadge">{initials(invite.team?.name ?? "No team")}</span>
              <span>
                <span className="staffname">{invite.team?.name ?? "No team"}</span>
              </span>
            </span>
            <span className="staffinviteactions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  void onReshare(invite);
                }}
              >
                Resend Invite
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onRevoke(invite.inviteId)}
              >
                Revoke
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
