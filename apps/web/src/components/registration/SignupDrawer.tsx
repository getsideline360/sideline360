"use client";

import type { ClubSignedPaper, RegistrationDetail, RegistrationPayment } from "@sm/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { registrationApi } from "@/lib/registration-api";
import { signupsApi } from "@/lib/signups-api";
import {
  athleteName,
  canShowPrivateOpen,
  formatPhone,
  mapSignupFailure,
  moneyLabel,
  paymentLabel,
  signupStatus,
  submittedDate,
} from "@/lib/signups-view";
import { Drawer } from "@/ui/Drawer";
import { Modal } from "@/ui/Modal";
import { ErrorState } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import { PAPER, sportLabel } from "./labels";
import { PrivateDetailsPanel } from "./PrivateDetailsPanel";

export function SignupDrawer({
  orgId,
  seasonId,
  registrationId,
  onClose,
}: {
  orgId: string;
  seasonId: string;
  registrationId: string | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const open = Boolean(registrationId);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ["signup", orgId, seasonId, registrationId],
    enabled: open,
    queryFn: () => signupsApi.detail(orgId, seasonId, registrationId as string),
  });
  const payment = useQuery({
    queryKey: ["signup-payment", orgId, seasonId, registrationId],
    enabled: open,
    queryFn: () => signupsApi.payment(orgId, seasonId, registrationId as string),
  });
  const papers = useQuery({
    queryKey: ["signup-papers", orgId, seasonId, registrationId],
    enabled: open && Boolean(detail.data?.can.seeWaivers),
    queryFn: () => signupsApi.papers(orgId, seasonId, registrationId as string),
  });
  const seasonWaivers = useQuery({
    queryKey: ["waivers", orgId, seasonId],
    enabled: open,
    queryFn: () => registrationApi.waivers(orgId, seasonId),
  });
  const season = useQuery({
    queryKey: ["season", orgId, seasonId],
    enabled: open,
    queryFn: () => registrationApi.season(orgId, seasonId),
  });

  useEffect(() => {
    if (!open || !registrationId) {
      setConfirmRemove(false);
      setPlaceError(null);
    }
  }, [open, registrationId]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["signup", orgId, seasonId, registrationId] });
    void queryClient.invalidateQueries({ queryKey: ["signups", orgId, seasonId] });
    void queryClient.invalidateQueries({ queryKey: ["season", orgId, seasonId] });
  };

  const place = useMutation({
    mutationFn: (divisionId: string) =>
      signupsApi.placeDivision(orgId, seasonId, registrationId as string, {
        expectedVersion: detail.data?.version ?? 1,
        divisionId,
      }),
    onSuccess: () => {
      setPlaceError(null);
      toast("Division saved");
      refresh();
    },
    onError: (error) => {
      const mapped = mapSignupFailure(error);
      setPlaceError(
        mapped.kind === "conflict"
          ? "Someone else changed this sign-up. Reload and try again."
          : "Could not save the division.",
      );
    },
  });

  const team = useMutation({
    mutationFn: (teamId: string | null) =>
      signupsApi.setTeam(orgId, seasonId, registrationId as string, {
        expectedVersion: detail.data?.version ?? 1,
        teamId,
      }),
    onSuccess: () => {
      setPlaceError(null);
      toast("Team saved");
      refresh();
    },
    onError: (error) => {
      const mapped = mapSignupFailure(error);
      setPlaceError(
        mapped.kind === "conflict"
          ? "Someone else changed this sign-up. Reload and try again."
          : "Could not save the team.",
      );
    },
  });

  const remove = useMutation({
    mutationFn: () =>
      signupsApi.remove(orgId, seasonId, registrationId as string, {
        expectedVersion: detail.data?.version ?? 1,
      }),
    onSuccess: () => {
      toast("Sign-up removed");
      setConfirmRemove(false);
      refresh();
      onClose();
    },
    onError: (error) => {
      const mapped = mapSignupFailure(error);
      setPlaceError(
        mapped.kind === "conflict"
          ? "Someone else changed this sign-up. Reload and try again."
          : "Could not remove this sign-up.",
      );
    },
  });

  const data = detail.data;
  const name = data ? athleteName(data.child) : "Sign-up";
  const required = seasonWaivers.data?.waivers.length ?? 0;
  const signed = papers.data?.papers.length ?? 0;
  const waiverSigned =
    required === 0 ||
    (seasonWaivers.data?.waivers ?? []).every((waiver) =>
      (papers.data?.papers ?? []).some((paper) => paper.kind === waiver.kind),
    );
  const headerStatus = data
    ? signupStatus({
        needsDivision: data.division === null,
        payment: payment.data?.status ?? null,
        waiverSigned,
        waiverRequired: required > 0,
      })
    : null;

  return (
    <>
      <Drawer
        open={open}
        className="regdrawer"
        kicker="Sign-up details"
        title={name}
        sub={
          data && headerStatus ? (
            <>
              <span className={`signupstatus ${headerStatus.key}`}>{headerStatus.label}</span>
              {` · ${data.division?.name ?? "Needs a division"} · ${data.season.name}`}
            </>
          ) : null
        }
        onClose={onClose}
        footer={
          data?.can.remove ? (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmRemove(true)}>
              Remove sign-up
            </button>
          ) : null
        }
      >
        {detail.isPending ? (
          <p role="status">Loading sign-up</p>
        ) : detail.error ? (
          <ErrorState title="Couldn't load this sign-up" onRetry={() => void detail.refetch()} />
        ) : data ? (
          <DrawerBody
            orgId={orgId}
            seasonId={seasonId}
            detail={data}
            payment={payment.data ?? null}
            papers={papers.data?.papers ?? []}
            requiredWaivers={required}
            signedWaivers={signed}
            programLabel={
              season.data
                ? `${season.data.name} ${sportLabel(season.data.sport)}`
                : data.season.name
            }
            drawerOpen={open}
            placeError={placeError}
            placing={place.isPending || team.isPending}
            onPlace={(divisionId) => place.mutate(divisionId)}
            onTeam={(teamId) => team.mutate(teamId)}
            onOpenPaper={async (kind) => {
              const blob = await signupsApi.openSignedPaper(orgId, seasonId, data.id, kind);
              const url = URL.createObjectURL(blob);
              window.open(url, "_blank", "noopener,noreferrer");
              window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
            }}
          />
        ) : null}
      </Drawer>
      <Modal
        open={confirmRemove}
        kicker="Sign-ups"
        title="Remove this sign-up?"
        onClose={() => setConfirmRemove(false)}
        footer={
          <div className="signupmodalacts">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmRemove(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Remove
            </button>
          </div>
        }
      >
        <p>The athlete leaves this season's sign-up list. This cannot be undone from the portal.</p>
      </Modal>
    </>
  );
}

function DrawerBody({
  orgId,
  seasonId,
  detail,
  payment,
  papers,
  requiredWaivers,
  signedWaivers,
  programLabel,
  drawerOpen,
  placeError,
  placing,
  onPlace,
  onTeam,
  onOpenPaper,
}: {
  orgId: string;
  seasonId: string;
  detail: RegistrationDetail;
  payment: RegistrationPayment | null;
  papers: ClubSignedPaper[];
  requiredWaivers: number;
  signedWaivers: number;
  programLabel: string;
  drawerOpen: boolean;
  placeError: string | null;
  placing: boolean;
  onPlace: (divisionId: string) => void;
  onTeam: (teamId: string | null) => void;
  onOpenPaper: (kind: ClubSignedPaper["kind"]) => Promise<void>;
}) {
  const guardian = detail.guardians.find((item) => item.isRegistrant) ?? detail.guardians[0];
  const [divisionId, setDivisionId] = useState(detail.division?.id ?? "");
  const [teamId, setTeamId] = useState(detail.team?.id ?? "");

  useEffect(() => {
    setDivisionId(detail.division?.id ?? "");
    setTeamId(detail.team?.id ?? "");
  }, [detail.division?.id, detail.team?.id]);

  return (
    <div className="signupdrawer">
      <div className="signuptile">
        <div className="signuptilecard">
          <strong>{paymentLabel(payment?.status ?? null)}</strong>
          <span className="signuptilelbl">
            {moneyLabel(payment?.feeCents ?? null) ?? "payment"}
          </span>
        </div>
        <div className="signuptilecard">
          <strong>
            {signedWaivers} of {requiredWaivers}
          </strong>
          <span className="signuptilelbl">waivers</span>
        </div>
      </div>

      <h3>Registration</h3>
      <dl className="signupdl">
        <div className="signupdlrow">
          <dt>Program</dt>
          <dd>{programLabel}</dd>
        </div>
        <div className="signupdlrow">
          <dt>Division</dt>
          <dd>{detail.division?.name ?? "Needs a division"}</dd>
        </div>
        <div className="signupdlrow">
          <dt>Guardian</dt>
          <dd>
            {guardian
              ? `${guardian.firstName} ${guardian.lastName} · ${formatPhone(guardian.phone)}`
              : "—"}
          </dd>
        </div>
        <div className="signupdlrow">
          <dt>Submitted</dt>
          <dd>{submittedDate(detail.registeredAt)}</dd>
        </div>
        <div className="signupdlrow">
          <dt>Team placement</dt>
          <dd>{detail.team?.name ?? "Unassigned"}</dd>
        </div>
      </dl>

      {detail.can.place ? (
        <label className="regfield">
          Place or move division
          <select
            className="input"
            value={divisionId}
            disabled={placing}
            onChange={(event) => {
              setDivisionId(event.target.value);
              if (event.target.value) onPlace(event.target.value);
            }}
          >
            <option value="">Choose a division</option>
            {detail.divisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {detail.can.setTeam ? (
        <label className="regfield">
          Place, move or take off team
          <select
            className="input"
            value={teamId}
            disabled={placing}
            onChange={(event) => {
              const next = event.target.value;
              setTeamId(next);
              onTeam(next === "" ? null : next);
            }}
          >
            <option value="">No team</option>
            {detail.teamChoices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {placeError ? (
        <p className="regerror" role="alert">
          {placeError}
        </p>
      ) : null}

      <h3>Signed waivers</h3>
      {papers.length === 0 ? (
        <p className="regmeta">No signed waivers on this sign-up.</p>
      ) : (
        <ul className="signuppapers">
          {papers.map((paper) => (
            <li key={paper.kind}>
              <span>
                {PAPER[paper.kind]} · {paper.answer === "declined" ? "Declined" : "Signed"}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void onOpenPaper(paper.kind)}
              >
                Open
              </button>
            </li>
          ))}
        </ul>
      )}

      {detail.details ? (
        <>
          <h3>Shared answers</h3>
          <dl className="signupdl">
            {detail.details.school ? (
              <div className="signupdlrow">
                <dt>School</dt>
                <dd>
                  {detail.details.school.school}
                  {detail.details.school.district ? ` · ${detail.details.school.district}` : ""}
                </dd>
              </div>
            ) : null}
            {detail.details.contacts.contact_1 ? (
              <div className="signupdlrow">
                <dt>Emergency contact</dt>
                <dd>
                  {detail.details.contacts.contact_1.name} ·{" "}
                  {formatPhone(detail.details.contacts.contact_1.phone)}
                </dd>
              </div>
            ) : null}
            {detail.details.contacts.contact_2 ? (
              <div className="signupdlrow">
                <dt>Second contact</dt>
                <dd>
                  {detail.details.contacts.contact_2.name} ·{" "}
                  {formatPhone(detail.details.contacts.contact_2.phone)}
                </dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : (
        <p className="regmeta">This family signed up before extra questions were asked.</p>
      )}

      <PrivateDetailsPanel
        orgId={orgId}
        seasonId={seasonId}
        registrationId={detail.id}
        canOpen={canShowPrivateOpen(detail)}
        drawerOpen={drawerOpen}
      />
    </div>
  );
}
