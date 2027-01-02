"use client";

import type { RoleDefinition, StaffInviteRow, StaffPerson } from "@sm/contracts";
import { useEffect, useMemo, useState } from "react";
import { createStaffInvite, reshareStaffInvite } from "@/lib/staff-api";
import {
  displayRoleLabel,
  invitableRoles,
  mapStaffFailure,
  staffFailureMessage,
  type TeamOption,
  teamHasHead,
} from "@/lib/staff-view";
import { Drawer } from "@/ui/Drawer";

type InviteResult = {
  inviteId: string;
  inviteUrl: string;
  shareMessage: string;
};

export function InviteDrawer({
  open,
  orgId,
  roles,
  teams,
  people,
  invites,
  canInvite,
  onClose,
  onInvited,
}: {
  open: boolean;
  orgId: string;
  roles: readonly RoleDefinition[];
  teams: readonly TeamOption[];
  people: readonly StaffPerson[];
  invites: readonly StaffInviteRow[];
  canInvite: boolean;
  onClose: () => void;
  onInvited: () => void;
}) {
  const choices = useMemo(() => invitableRoles(roles), [roles]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState("");
  const [teamId, setTeamId] = useState("");
  const [position, setPosition] = useState<"head" | "assistant" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InviteResult | null>(null);
  const [inviteId, setInviteId] = useState(() => crypto.randomUUID());

  const role = choices.find((item) => item.key === roleKey) ?? choices[0];

  useEffect(() => {
    if (!open) return;
    setInviteId(crypto.randomUUID());
    setName("");
    setEmail("");
    setRoleKey("");
    setTeamId("");
    setPosition("");
    setBusy(false);
    setError(null);
    setResult(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!roleKey && choices.length > 0) {
      const preferred = choices.find((item) => item.positions) ?? choices[0];
      if (preferred) {
        setRoleKey(preferred.key);
        const nextTeam = teamId || teams[0]?.id || "";
        setPosition(
          preferred.positions
            ? teamHasHead(people, invites, nextTeam, preferred.key)
              ? "assistant"
              : "head"
            : "",
        );
      }
    }
    if (!teamId && teams[0]) setTeamId(teams[0].id);
  }, [open, choices, teams, roleKey, teamId, people, invites]);

  async function send() {
    if (!role || !canInvite) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createStaffInvite(orgId, {
        id: inviteId,
        inviteeName: name.trim(),
        contact: { kind: "email", value: email.trim() },
        roleKey: role.key,
        ...(role.scope === "team" && teamId ? { teamId } : {}),
        ...(role.positions && position ? { position } : {}),
      });
      let inviteUrl = created.inviteUrl;
      let shareMessage = created.shareMessage;
      if (created.replayed || !inviteUrl || !shareMessage) {
        const reshared = await reshareStaffInvite(created.invite.inviteId);
        inviteUrl = reshared.inviteUrl;
        shareMessage = reshared.shareMessage;
      }
      setResult({
        inviteId: created.invite.inviteId,
        inviteUrl,
        shareMessage,
      });
      onInvited();
    } catch (caught) {
      setError(staffFailureMessage(mapStaffFailure(caught)));
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setError("Could not copy. Select the text and copy it yourself.");
    }
  }

  return (
    <Drawer
      open={open}
      kicker="Coaches · Invite"
      title={result ? "Invite link" : "Invite coach"}
      sub={
        result
          ? "Share this sign-in link with the person you invited."
          : "Send a sign-in link for a coach or staff member."
      }
      onClose={onClose}
      footer={
        result ? (
          <button type="button" className="btn btn-blue" onClick={onClose}>
            Done
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-blue"
            disabled={busy || !canInvite || !name.trim() || !email.trim() || !role}
            onClick={() => {
              void send();
            }}
          >
            Send Invite
          </button>
        )
      }
    >
      <div className="staffdrawer staffinvitedrawer">
        {/* TODO: after PR 2 merges, pass className="regdrawer" to Drawer and drop the local title rule. */}
        {error ? (
          <p className="staffbanner" role="alert">
            {error}
          </p>
        ) : null}
        {result ? (
          <div className="stafflinkbox">
            <label className="stafffield">
              Invite link
              <input className="input" readOnly value={result.inviteUrl} />
            </label>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void copy(result.inviteUrl)}
            >
              Copy link
            </button>
            <label className="stafffield">
              Share message
              <textarea className="input" readOnly rows={5} value={result.shareMessage} />
            </label>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void copy(result.shareMessage)}
            >
              Copy message
            </button>
          </div>
        ) : (
          <>
            {!canInvite ? (
              <p className="staffbanner">This club has reached its staff invite limit.</p>
            ) : null}
            <h3 className="staffsection">Invite details</h3>
            <div className="stafffield">
              <label htmlFor="staff-invite-name">Name</label>
              <input
                id="staff-invite-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
              />
            </div>
            <div className="stafffield">
              <label htmlFor="staff-invite-email">Email</label>
              <input
                id="staff-invite-email"
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
              />
            </div>
            <div className="stafffield">
              <label htmlFor="staff-invite-role">Role</label>
              <select
                id="staff-invite-role"
                className="input"
                value={role?.key ?? ""}
                onChange={(event) => {
                  const next = choices.find((item) => item.key === event.target.value);
                  setRoleKey(event.target.value);
                  setPosition(next?.positions ? "head" : "");
                }}
              >
                {choices.map((item) => (
                  <option key={item.key} value={item.key}>
                    {displayRoleLabel(item)}
                  </option>
                ))}
              </select>
            </div>
            {role?.scope === "team" ? (
              <div className="stafffield">
                <label htmlFor="staff-invite-team">Team</label>
                <select
                  id="staff-invite-team"
                  className="input"
                  value={teamId}
                  onChange={(event) => {
                    const nextTeam = event.target.value;
                    setTeamId(nextTeam);
                    if (
                      role?.positions &&
                      position === "head" &&
                      teamHasHead(people, invites, nextTeam, role.key)
                    ) {
                      setPosition("assistant");
                    }
                  }}
                >
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {role?.positions ? (
              <div className="stafffield">
                <label htmlFor="staff-invite-position">Position</label>
                <select
                  id="staff-invite-position"
                  className="input"
                  value={position}
                  onChange={(event) =>
                    setPosition(event.target.value === "assistant" ? "assistant" : "head")
                  }
                >
                  <option value="head">{role.positions.head}</option>
                  <option value="assistant">{role.positions.assistant}</option>
                </select>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Drawer>
  );
}
