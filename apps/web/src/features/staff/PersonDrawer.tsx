"use client";

import type { RoleDefinition, StaffMember } from "@sm/contracts";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  assignStaffMember,
  fetchStaffPerson,
  removePersonFromStaff,
  removeStaffAssignment,
  removeStaffRole,
  setStaffAssignmentPosition,
} from "@/lib/staff-api";
import {
  allAssignmentIds,
  assignmentIdsForMembership,
  displayRoleLabel,
  initials,
  mapStaffFailure,
  nonAdminMembershipIds,
  personName,
  personRoleLine,
  positionLabel,
  roleByKey,
  staffFailureMessage,
  type TeamOption,
  teamAssignableRoles,
} from "@/lib/staff-view";
import { Drawer } from "@/ui/Drawer";
import { Modal } from "@/ui/Modal";

type Confirm =
  | { kind: "remove-team"; teamId: string; assignmentId: string; version: number; teamName: string }
  | { kind: "remove-role"; membershipId: string; roleKey: string; label: string }
  | { kind: "remove-staff" };

export function PersonDrawer({
  open,
  orgId,
  seasonId,
  adultId,
  roles,
  teams,
  onClose,
  onChanged,
}: {
  open: boolean;
  orgId: string;
  seasonId: string | null;
  adultId: string | null;
  roles: readonly RoleDefinition[];
  teams: readonly TeamOption[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [person, setPerson] = useState<StaffMember | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addTeamId, setAddTeamId] = useState("");
  const [addRoleKey, setAddRoleKey] = useState("");
  const [addPosition, setAddPosition] = useState<"head" | "assistant" | "">("");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const assignable = useMemo(() => teamAssignableRoles(roles), [roles]);
  const seasonAssignments =
    person?.seasons.find((row) => row.season.id === seasonId)?.assignments ?? [];

  useEffect(() => {
    if (!open || !adultId) {
      setPerson(null);
      setMenuId(null);
      setDetailId(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchStaffPerson(orgId, adultId)
      .then((next) => {
        if (!cancelled) setPerson(next);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setPerson(null);
        setError(staffFailureMessage(mapStaffFailure(caught)));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, adultId, orgId]);

  useEffect(() => {
    setAddTeamId(teams[0]?.id ?? "");
    setAddRoleKey(assignable[0]?.key ?? "");
    setAddPosition(assignable[0]?.positions ? "assistant" : "");
  }, [teams, assignable]);

  const addRole = assignable.find((role) => role.key === addRoleKey) ?? assignable[0];

  async function reload() {
    if (!adultId) return;
    setPerson(await fetchStaffPerson(orgId, adultId));
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
      onChanged();
    } catch (caught) {
      const kind = mapStaffFailure(caught);
      setError(staffFailureMessage(kind));
      if (kind === "conflict" || kind === "gone") {
        await reload();
        onChanged();
      }
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  const title = person ? personName(person) : "Staff member";
  const sub = person
    ? personRoleLine({ memberships: person.memberships, assignments: seasonAssignments }, roles)
    : undefined;

  return (
    <>
      <Drawer open={open} kicker="Coach details" title={title} sub={sub} onClose={onClose}>
        <div className="staffdrawer">
          {/* TODO: after PR 2 merges, pass className="regdrawer" to Drawer and drop the local title rule. */}
          {loading ? <p>Loading staff member…</p> : null}
          {error ? (
            <p className="staffbanner" role="alert">
              {error}
            </p>
          ) : null}
          {person ? (
            <div className="staffassign">
              <section>
                <div className="staffassignhead">
                  <h3>Assigned Team & Role</h3>
                </div>
                {seasonAssignments.length === 0 ? (
                  <p className="staffmeta">No team this season</p>
                ) : (
                  seasonAssignments.map((assignment) => {
                    const role = roleByKey(roles, assignment.roleKey);
                    const roleText =
                      positionLabel(role, assignment.position) || displayRoleLabel(role);
                    const open = detailId === assignment.assignmentId;
                    return (
                      <div key={assignment.assignmentId} className="staffassignrow">
                        <div className="row">
                          <div className="staffperson">
                            <span className="staffteambadge" aria-hidden="true">
                              {initials(assignment.teamName)}
                            </span>
                            <span className="staffname">{assignment.teamName}</span>
                            {roleText ? <span className="pill">{roleText}</span> : null}
                          </div>
                          <Link href={`/orgs/${orgId}/teams`}>Open Team →</Link>
                          <button
                            type="button"
                            className="staffmenu"
                            aria-label={`Actions for ${assignment.teamName}`}
                            aria-expanded={menuId === assignment.assignmentId}
                            onClick={() =>
                              setMenuId((current) =>
                                current === assignment.assignmentId
                                  ? null
                                  : assignment.assignmentId,
                              )
                            }
                          >
                            ⋯
                          </button>
                        </div>
                        {menuId === assignment.assignmentId ? (
                          <div className="staffmenulist">
                            {role?.positions ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailId(assignment.assignmentId);
                                  setMenuId(null);
                                }}
                              >
                                Change position
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                setMenuId(null);
                                setConfirm({
                                  kind: "remove-team",
                                  teamId: assignment.teamId,
                                  assignmentId: assignment.assignmentId,
                                  version: assignment.version,
                                  teamName: assignment.teamName,
                                });
                              }}
                            >
                              Remove from team
                            </button>
                          </div>
                        ) : null}
                        {open && role?.positions ? (
                          <label className="stafffield">
                            Position
                            <select
                              className="input"
                              disabled={busy || !seasonId}
                              value={assignment.position ?? "head"}
                              onChange={(event) => {
                                const next =
                                  event.target.value === "assistant" ? "assistant" : "head";
                                if (!seasonId || next === assignment.position) return;
                                const head = seasonAssignments.find(
                                  (row) =>
                                    row.teamId === assignment.teamId &&
                                    row.roleKey === assignment.roleKey &&
                                    row.position === "head",
                                );
                                void run(async () => {
                                  await setStaffAssignmentPosition(
                                    orgId,
                                    seasonId,
                                    assignment.teamId,
                                    assignment.assignmentId,
                                    {
                                      expectedVersion: assignment.version,
                                      position: next,
                                      expectedHeadAssignmentId: head?.assignmentId ?? null,
                                    },
                                  );
                                });
                              }}
                            >
                              <option value="head">{role.positions.head}</option>
                              <option value="assistant">{role.positions.assistant}</option>
                            </select>
                          </label>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </section>

              <section>
                <h3>Add Team</h3>
                <label className="stafffield" htmlFor="staff-add-team">
                  Team
                  <select
                    id="staff-add-team"
                    className="input"
                    value={addTeamId}
                    onChange={(event) => setAddTeamId(event.target.value)}
                  >
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="stafffield" htmlFor="staff-add-role">
                  Role
                  <select
                    id="staff-add-role"
                    className="input"
                    value={addRole?.key ?? ""}
                    onChange={(event) => {
                      const next = assignable.find((role) => role.key === event.target.value);
                      setAddRoleKey(event.target.value);
                      setAddPosition(next?.positions ? "head" : "");
                    }}
                  >
                    {assignable.map((role) => (
                      <option key={role.key} value={role.key}>
                        {displayRoleLabel(role)}
                      </option>
                    ))}
                  </select>
                </label>
                {addRole?.positions ? (
                  <label className="stafffield" htmlFor="staff-add-position">
                    Position
                    <select
                      id="staff-add-position"
                      className="input"
                      value={addPosition}
                      onChange={(event) =>
                        setAddPosition(event.target.value === "assistant" ? "assistant" : "head")
                      }
                    >
                      <option value="head">{addRole.positions.head}</option>
                      <option value="assistant">{addRole.positions.assistant}</option>
                    </select>
                  </label>
                ) : null}
                <button
                  type="button"
                  className="btn btn-blue"
                  disabled={busy || !seasonId || !addTeamId || !addRole}
                  onClick={() => {
                    if (!seasonId || !addRole || !adultId) return;
                    void run(async () => {
                      await assignStaffMember(orgId, seasonId, addTeamId, {
                        id: crypto.randomUUID(),
                        adultId,
                        roleKey: addRole.key,
                        position: addRole.positions
                          ? addPosition === "assistant"
                            ? "assistant"
                            : "head"
                          : null,
                      });
                    });
                  }}
                >
                  Add Team
                </button>
              </section>

              {person.can.removeRole
                ? person.memberships
                    .filter((membership) => !roleByKey(roles, membership.roleKey)?.isAdmin)
                    .map((membership) => {
                      const role = roleByKey(roles, membership.roleKey);
                      return (
                        <button
                          key={membership.membershipId}
                          type="button"
                          className="btn btn-ghost"
                          disabled={busy}
                          onClick={() =>
                            setConfirm({
                              kind: "remove-role",
                              membershipId: membership.membershipId,
                              roleKey: membership.roleKey,
                              label: displayRoleLabel(role) || "role",
                            })
                          }
                        >
                          Remove as {displayRoleLabel(role) || "role"}
                        </button>
                      );
                    })
                : null}

              {person.can.removeFromStaff ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() => setConfirm({ kind: "remove-staff" })}
                >
                  Remove from staff
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Drawer>

      <Modal
        open={confirm !== null}
        title={
          confirm?.kind === "remove-team"
            ? "Remove from team"
            : confirm?.kind === "remove-role"
              ? `Remove as ${confirm.label}`
              : "Remove from staff"
        }
        onClose={() => setConfirm(null)}
        footer={
          <div className="actions">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={busy}
              onClick={() => {
                if (!confirm || !person || !adultId) return;
                if (confirm.kind === "remove-team") {
                  if (!seasonId) return;
                  void run(async () => {
                    await removeStaffAssignment(
                      orgId,
                      seasonId,
                      confirm.teamId,
                      confirm.assignmentId,
                      confirm.version,
                    );
                  });
                  return;
                }
                if (confirm.kind === "remove-role") {
                  void run(async () => {
                    await removeStaffRole(
                      orgId,
                      confirm.membershipId,
                      assignmentIdsForMembership(person, confirm.roleKey),
                    );
                  });
                  return;
                }
                void run(async () => {
                  await removePersonFromStaff(orgId, adultId, {
                    expectedMembershipIds: nonAdminMembershipIds(person, roles),
                    expectedAssignmentIds: allAssignmentIds(person),
                  });
                  onClose();
                });
              }}
            >
              Confirm
            </button>
          </div>
        }
      >
        <p>
          {confirm?.kind === "remove-team"
            ? `Remove ${title} from ${confirm.teamName}?`
            : confirm?.kind === "remove-role"
              ? `Remove ${title} as ${confirm.label}? Team assignments for that role will end.`
              : `Remove ${title} from staff? Their staff roles and team assignments will end.`}
        </p>
      </Modal>
    </>
  );
}
