"use client";

import {
  type Division,
  FEE_MAX_CENTS,
  FEE_MIN_CENTS,
  type SeasonDetail,
  type SeasonFees,
  type SeasonQuestions,
  type SeasonWaivers,
} from "@sm/contracts";
import {
  CHILD_SIGNS_AT_FIRST,
  DIVISION_BASES,
  type DivisionBasis,
  EQUIPMENT_MAX_CENTS,
  EQUIPMENT_MIN_CENTS,
  PLACE_LIMIT_MAX,
  PLACE_LIMIT_MIN,
  SPORTS,
  type Sport,
  SWITCHED_ITEMS,
  type SwitchedItem,
  WAIVER_KINDS,
  type WaiverKind,
} from "@sm/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { registrationApi } from "@/lib/registration-api";
import {
  divisionCreateBody,
  feeAmountFromInput,
  feeInputFromCents,
  mapSetupFailure,
  newId,
  questionsSaveBody,
  type SetupFailure,
  seasonUpdateBody,
  waiverSetBody,
} from "@/lib/registration-setup";
import { uploadWaiverPdf, WAIVER_UPLOAD_ENABLED } from "@/lib/waiver-upload";
import { Drawer } from "@/ui/Drawer";
import { AdminPageHead } from "@/ui/PageHead";
import { EmptyState, ErrorState } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import {
  ALWAYS_ASKED,
  basisLabel,
  divisionRange,
  PAPER,
  QUESTION_DETAILS,
  QUESTION_LABELS,
  REQUIRED_WAIVERS,
  registrationStatus,
  sportLabel,
} from "./labels";
import { NotFoundCard } from "./NotFoundCard";

export function RegistrationSetup({ orgId, seasonId }: { orgId: string; seasonId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [banner, setBanner] = useState<SetupFailure | null>(null);
  const [divisionOpen, setDivisionOpen] = useState(false);
  const [editDivision, setEditDivision] = useState<Division | null>(null);
  const [waiverKind, setWaiverKind] = useState<WaiverKind | null>(null);

  const season = useQuery({
    queryKey: ["season", orgId, seasonId],
    queryFn: () => registrationApi.season(orgId, seasonId),
  });
  const fees = useQuery({
    queryKey: ["fees", orgId, seasonId],
    queryFn: () => registrationApi.fees(orgId, seasonId),
  });
  const questions = useQuery({
    queryKey: ["questions", orgId, seasonId],
    queryFn: () => registrationApi.questions(orgId, seasonId),
  });
  const waivers = useQuery({
    queryKey: ["waivers", orgId, seasonId],
    queryFn: () => registrationApi.waivers(orgId, seasonId),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["season", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["fees", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["questions", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["waivers", orgId, seasonId] }),
      queryClient.invalidateQueries({ queryKey: ["admin-org", orgId] }),
    ]);
  };

  const onFail = (error: unknown) => {
    const mapped = mapSetupFailure(error);
    setBanner(mapped);
    if (mapped.kind === "conflict") void refresh();
  };

  if (season.isPending || fees.isPending || questions.isPending || waivers.isPending) {
    return (
      <div className="card regcard" role="status">
        <div className="portalskeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="sr-only">Loading setup</p>
      </div>
    );
  }

  const loadError = season.error ?? fees.error ?? questions.error ?? waivers.error;
  if (loadError) {
    const mapped = mapSetupFailure(loadError);
    if (mapped.kind === "denied") {
      return (
        <ErrorState
          title="Registrations are managed by admins"
          detail="Only Org Admins for this club can open this page."
        />
      );
    }
    if (mapped.kind === "not-found") {
      return <NotFoundCard orgId={orgId} />;
    }
    return (
      <ErrorState
        title="Couldn't load setup"
        detail="Check your connection and try again."
        onRetry={() => {
          void season.refetch();
          void fees.refetch();
          void questions.refetch();
          void waivers.refetch();
        }}
      />
    );
  }

  if (!season.data || !fees.data || !questions.data || !waivers.data) {
    return <ErrorState title="Couldn't load setup" />;
  }

  const detail = season.data;
  const status = registrationStatus(detail.registration);
  const canEdit = detail.can.edit;

  return (
    <div className="regsetup">
      <p className="regback">
        <Link className="regbacklink" href={`/orgs/${orgId}/registrations`}>
          ‹ Registrations hub
        </Link>
        <span className="regbacksep">›</span>
        <span>{detail.name}</span>
      </p>
      <AdminPageHead
        kicker={`${detail.name} registration setup · step ${step} of 2`}
        title={step === 1 ? "Season, divisions and player fields" : "Waivers"}
        sub={
          status.key === "live"
            ? "Live"
            : status.key === "closed"
              ? "Closed"
              : "Draft · sign-ups not opened yet"
        }
      />
      <div className="regsteprow">
        <ol className="regsteps">
          <li>
            <button type="button" className={step === 1 ? "on" : ""} onClick={() => setStep(1)}>
              <span className="regstepnum">{step > 1 ? "✓" : "1"}</span>
              Season & Divisions
            </button>
          </li>
          <li>
            <button type="button" className={step === 2 ? "on" : ""} onClick={() => setStep(2)}>
              <span className="regstepnum">2</span>
              Waivers
            </button>
          </li>
        </ol>
        <span className={`regstatus ${status.key}`}>{status.label}</span>
      </div>

      {banner ? <ConflictBanner failure={banner} onDismiss={() => setBanner(null)} /> : null}

      {step === 1 ? (
        <StepOne
          key={`${detail.version}-${fees.data.fee?.version ?? 0}-${questions.data.version}`}
          orgId={orgId}
          detail={detail}
          fees={fees.data}
          questions={questions.data}
          canEdit={canEdit}
          onFail={onFail}
          onSaved={async (message) => {
            setBanner(null);
            await refresh();
            toast(message);
          }}
          onAddDivision={() => {
            setEditDivision(null);
            setDivisionOpen(true);
          }}
          onEditDivision={(division) => {
            setEditDivision(division);
            setDivisionOpen(true);
          }}
        />
      ) : (
        <StepTwo
          waivers={waivers.data}
          canEdit={canEdit}
          onAssign={(kind) => setWaiverKind(kind)}
          onRemove={async (kind, version) => {
            try {
              await registrationApi.removeWaiver(orgId, seasonId, kind, version);
              await refresh();
              toast("Waiver removed");
            } catch (error) {
              onFail(error);
            }
          }}
          onView={async (fileId, name) => {
            const blob = await registrationApi.openWaiver(orgId, fileId);
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = name;
            link.click();
            URL.revokeObjectURL(url);
          }}
        />
      )}

      <div className="regpagefoot">
        {step === 2 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
            Back to Season & Divisions
          </button>
        ) : (
          <span />
        )}
        <LastSaved
          at={latestSaved([
            detail.updatedAt,
            fees.data.fee?.updatedAt,
            ...waivers.data.waivers.map((waiver) => waiver.updatedAt),
          ])}
        />
        {step === 1 ? (
          <button type="button" className="btn btn-blue" onClick={() => setStep(2)}>
            Next: Waivers
          </button>
        ) : (
          <span />
        )}
      </div>

      <DivisionDrawer
        key={editDivision?.id ?? "new-division"}
        open={divisionOpen}
        orgId={orgId}
        season={detail}
        division={editDivision}
        onClose={() => setDivisionOpen(false)}
        onSaved={async () => {
          setDivisionOpen(false);
          await refresh();
          toast("Division saved");
        }}
        onFail={onFail}
      />
      <WaiverDrawer
        key={waiverKind ?? "waiver"}
        open={waiverKind !== null}
        orgId={orgId}
        seasonId={seasonId}
        kind={waiverKind}
        current={waivers.data.waivers.find((item) => item.kind === waiverKind) ?? null}
        onClose={() => setWaiverKind(null)}
        onSaved={async () => {
          setWaiverKind(null);
          await refresh();
          toast("Waiver saved");
        }}
        onFail={onFail}
      />
    </div>
  );
}

function QuestionSwitch({
  checked,
  disabled,
  labelledBy,
  onToggle,
}: {
  checked: boolean;
  disabled: boolean;
  labelledBy: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`regswitch${checked ? " on" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="regswitchtrack" aria-hidden="true">
        <span className="regswitchthumb" />
      </span>
      <span>{checked ? "On" : "Off"}</span>
    </button>
  );
}

function latestSaved(values: Array<string | null | undefined>): string | null {
  let latest: string | null = null;
  let latestMs = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const ms = Date.parse(value);
    if (Number.isNaN(ms) || ms < latestMs) continue;
    latest = value;
    latestMs = ms;
  }
  return latest;
}

function LastSaved({ at }: { at: string | null }) {
  if (!at) return <span />;
  return <span className="regmeta">Last saved {formatSaved(at)}</span>;
}

function formatSaved(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function dollarsFromCents(cents: number): string {
  const dollars = cents / 100;
  return cents % 100 === 0
    ? `$${dollars.toLocaleString("en-US")}`
    : `$${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function feeRangeMessage(): string {
  return `Enter an amount from ${dollarsFromCents(FEE_MIN_CENTS)} to ${dollarsFromCents(FEE_MAX_CENTS)}, or leave the field empty for no fee.`;
}

function ConflictBanner({ failure, onDismiss }: { failure: SetupFailure; onDismiss: () => void }) {
  let text: string;
  switch (failure.kind) {
    case "conflict":
      text = `Someone else saved this first${failure.changedBy ? ` (${failure.changedBy})` : ""}. The latest values are loaded. Review and save again.`;
      break;
    case "validation":
      text = "Check the fields marked below and try again.";
      break;
    case "denied":
      text = "You cannot change this club.";
      break;
    case "not-found":
      text = "This season is not in this club, or it is no longer available.";
      break;
    case "sign-in":
      text = "Sign in again to save.";
      break;
    case "error":
      text = "The save failed. Try again.";
      break;
    default: {
      const exhaustive: never = failure;
      text = exhaustive;
    }
  }
  return (
    <div className="regbanner" role="alert">
      <p>{text}</p>
      <button type="button" className="btn btn-ghost" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

function StepOne({
  orgId,
  detail,
  fees,
  questions,
  canEdit,
  onFail,
  onSaved,
  onAddDivision,
  onEditDivision,
}: {
  orgId: string;
  detail: SeasonDetail;
  fees: SeasonFees;
  questions: SeasonQuestions;
  canEdit: boolean;
  onFail: (error: unknown) => void;
  onSaved: (message: string) => Promise<void>;
  onAddDivision: () => void;
  onEditDivision: (division: Division) => void;
}) {
  const [name, setName] = useState(detail.name);
  const [sport, setSport] = useState<Sport>(detail.sport);
  const [startDate, setStartDate] = useState(detail.startDate);
  const [endDate, setEndDate] = useState(detail.endDate);
  const [ageAsOf, setAgeAsOf] = useState(detail.ageAsOf);
  const [feeText, setFeeText] = useState(feeInputFromCents(fees.fee?.amountCents ?? null));
  const [feeInvalid, setFeeInvalid] = useState(false);
  const [on, setOn] = useState<Set<SwitchedItem>>(new Set(questions.items));

  const saveSeason = useMutation({
    mutationFn: () =>
      registrationApi.updateSeason(
        orgId,
        detail.id,
        seasonUpdateBody({
          expectedVersion: detail.version,
          name,
          sport,
          startDate,
          endDate,
          ageAsOf,
        }),
      ),
    onSuccess: () => onSaved("Season saved"),
    onError: onFail,
  });

  const saveFee = useMutation({
    mutationFn: (amountCents: number | null) =>
      registrationApi.setFee(orgId, detail.id, {
        expectedVersion: fees.fee?.version ?? null,
        amountCents,
      }),
    onSuccess: () => onSaved("Fee saved"),
    onError: (error) => {
      const mapped = mapSetupFailure(error);
      if (mapped.kind === "validation") setFeeInvalid(true);
      onFail(error);
    },
  });

  const saveQuestions = useMutation({
    mutationFn: () =>
      registrationApi.setQuestions(orgId, detail.id, questionsSaveBody(questions.version, [...on])),
    onSuccess: () => onSaved("Questions saved"),
    onError: onFail,
  });

  const removeDivision = useMutation({
    mutationFn: (division: Division) =>
      registrationApi.removeDivision(orgId, detail.id, division.id, division.version),
    onSuccess: () => onSaved("Division removed"),
    onError: onFail,
  });

  return (
    <div className="regstepcols">
      <div className="regstepmain">
        <section className="card regsection">
          <h2>
            <span className="regstepnum">1</span> Season
          </h2>
          <div className="reggrid">
            <label className="regfield">
              Season name
              <input
                className="input"
                value={name}
                disabled={!canEdit}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="regfield">
              Sport
              <select
                className="input"
                value={sport}
                disabled={!canEdit}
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
                disabled={!canEdit}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </label>
            <label className="regfield">
              End date
              <input
                className="input"
                type="date"
                value={endDate}
                disabled={!canEdit}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
            <label className="regfield">
              Age as of
              <input
                className="input"
                type="date"
                value={ageAsOf}
                disabled={!canEdit}
                onChange={(event) => setAgeAsOf(event.target.value)}
              />
            </label>
          </div>
          {canEdit ? (
            <div className="regsecfoot">
              <span className="regmeta">Last saved {formatSaved(detail.updatedAt)}</span>
              <button
                type="button"
                className="btn btn-blue"
                disabled={saveSeason.isPending}
                onClick={() => saveSeason.mutate()}
              >
                Save season
              </button>
            </div>
          ) : null}
        </section>

        <section className="card regsection">
          <div className="regsectionhead">
            <h2>
              <span className="regstepnum">2</span> Divisions
            </h2>
            {canEdit && detail.can.addDivision ? (
              <button type="button" className="btn btn-ghost" onClick={onAddDivision}>
                Add Division
              </button>
            ) : null}
          </div>
          {detail.divisions.length === 0 ? (
            <EmptyState
              title="Add your first division"
              detail="Each division can have a place cap."
            />
          ) : (
            <table className="regtable">
              <thead>
                <tr>
                  <th>Division name</th>
                  <th>Range</th>
                  <th>Cap</th>
                  <th> </th>
                </tr>
              </thead>
              <tbody>
                {detail.divisions.map((division) => (
                  <tr key={division.id}>
                    <td>{division.name}</td>
                    <td>{divisionRange(division.basis, division.rangeFrom, division.rangeTo)}</td>
                    <td>{division.placeLimit === null ? "No cap" : division.placeLimit}</td>
                    <td className="regactions">
                      {division.can.edit ? (
                        <button
                          type="button"
                          className="regtextlink"
                          onClick={() => onEditDivision(division)}
                        >
                          Edit
                        </button>
                      ) : null}
                      {division.can.remove ? (
                        <button
                          type="button"
                          className="regtextlink"
                          onClick={() => removeDivision.mutate(division)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card regsection">
          <h2>
            <span className="regstepnum">3</span> Season fee
          </h2>
          <label className="regfield">
            Amount families pay
            <input
              className="input"
              value={feeText}
              disabled={!fees.can.setFee}
              onChange={(event) => {
                setFeeText(event.target.value);
                setFeeInvalid(false);
              }}
            />
          </label>
          {feeInvalid ? (
            <p className="regerror" role="alert">
              {feeRangeMessage()}
            </p>
          ) : null}
          {fees.can.setFee ? (
            <div className="regsecfoot">
              <LastSaved at={fees.fee?.updatedAt ?? null} />
              <button
                type="button"
                className="btn btn-blue"
                disabled={saveFee.isPending}
                onClick={() => {
                  const parsed = feeAmountFromInput(feeText);
                  if (
                    !parsed.ok ||
                    (parsed.cents !== null &&
                      (parsed.cents < FEE_MIN_CENTS || parsed.cents > FEE_MAX_CENTS))
                  ) {
                    setFeeInvalid(true);
                    return;
                  }
                  saveFee.mutate(parsed.cents);
                }}
              >
                Save fee
              </button>
            </div>
          ) : null}
        </section>
      </div>

      <section className="card regsection regstepside">
        <h2>
          <span className="regstepnum">4</span> Sign-up questions
        </h2>
        <p className="regmeta">Always asked</p>
        <ul className="reglocked">
          {ALWAYS_ASKED.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <span className="regsub">{item.detail}</span>
            </li>
          ))}
        </ul>
        <ul className="regswitches">
          {SWITCHED_ITEMS.map((item) => {
            const checked = on.has(item);
            const labelId = `question-${item}`;
            return (
              <li key={item}>
                <span>
                  <strong id={labelId}>{QUESTION_LABELS[item]}</strong>
                  <span className="regsub">{QUESTION_DETAILS[item]}</span>
                </span>
                <QuestionSwitch
                  checked={checked}
                  disabled={!canEdit}
                  labelledBy={labelId}
                  onToggle={() => {
                    const next = new Set(on);
                    if (checked) next.delete(item);
                    else next.add(item);
                    setOn(next);
                  }}
                />
              </li>
            );
          })}
        </ul>
        {canEdit ? (
          <div className="regsecfoot">
            <span />
            <button
              type="button"
              className="btn btn-blue"
              disabled={saveQuestions.isPending}
              onClick={() => saveQuestions.mutate()}
            >
              Save questions
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function StepTwo({
  waivers,
  canEdit,
  onAssign,
  onRemove,
  onView,
}: {
  waivers: SeasonWaivers;
  canEdit: boolean;
  onAssign: (kind: WaiverKind) => void;
  onRemove: (kind: WaiverKind, version: number) => Promise<void>;
  onView: (fileId: string, name: string) => Promise<void>;
}) {
  const byKind = useMemo(() => {
    const map = new Map(waivers.waivers.map((item) => [item.kind, item]));
    return map;
  }, [waivers]);

  return (
    <section className="card regsection">
      <h2>
        <span className="regstepnum">1</span> Waivers
      </h2>
      <p className="regmeta">
        {WAIVER_UPLOAD_ENABLED
          ? "Upload one PDF per kind, then assign it. Families type a name at sign-up."
          : "Families type a name at sign-up. Uploading a PDF from the browser is not available. If a PDF is already assigned, you can change who signs and the equipment amount."}
      </p>
      <ul className="regwaivers">
        {WAIVER_KINDS.map((kind) => {
          const current = byKind.get(kind);
          return (
            <li key={kind}>
              <div>
                <strong>{PAPER[kind]}</strong>
                <span className="regsub">
                  {current
                    ? `${current.name}${current.childSigns ? " · child signs" : ""}${
                        current.amountCents !== null
                          ? ` · $${(current.amountCents / 100).toFixed(2)}`
                          : ""
                      }`
                    : "No PDF assigned"}
                </span>
              </div>
              <div className="regactions">
                {current ? (
                  <span className={`regbadge${REQUIRED_WAIVERS.has(kind) ? " req" : ""}`}>
                    {REQUIRED_WAIVERS.has(kind) ? "Required" : "Optional"} · At sign-up
                  </span>
                ) : null}
                {current ? (
                  <button
                    type="button"
                    className="regtextlink"
                    onClick={() => void onView(current.fileId, current.name)}
                  >
                    View
                  </button>
                ) : null}
                {canEdit && (WAIVER_UPLOAD_ENABLED || current) ? (
                  <button type="button" className="regtextlink" onClick={() => onAssign(kind)}>
                    {WAIVER_UPLOAD_ENABLED ? (current ? "Replace" : "Upload") : "Edit"}
                  </button>
                ) : null}
                {canEdit && !current && !WAIVER_UPLOAD_ENABLED ? (
                  <span className="regsub">PDF upload unavailable</span>
                ) : null}
                {canEdit && current ? (
                  <button
                    type="button"
                    className="regtextlink"
                    onClick={() => void onRemove(kind, current.version)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DivisionDrawer({
  open,
  orgId,
  season,
  division,
  onClose,
  onSaved,
  onFail,
}: {
  open: boolean;
  orgId: string;
  season: SeasonDetail;
  division: Division | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onFail: (error: unknown) => void;
}) {
  const [name, setName] = useState(division?.name ?? "");
  const [basis, setBasis] = useState<DivisionBasis>(division?.basis ?? "grade");
  const [rangeFrom, setRangeFrom] = useState(String(division?.rangeFrom ?? 0));
  const [rangeTo, setRangeTo] = useState(String(division?.rangeTo ?? 2));
  const [weight, setWeight] = useState(division?.weightLimitLb?.toString() ?? "");
  const [cap, setCap] = useState(division?.placeLimit?.toString() ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const placeLimit = cap.trim() === "" ? null : Number(cap);
      if (
        placeLimit !== null &&
        (!Number.isInteger(placeLimit) ||
          placeLimit < PLACE_LIMIT_MIN ||
          placeLimit > PLACE_LIMIT_MAX)
      ) {
        throw new Error("cap");
      }
      const weightLimitLb = weight.trim() === "" ? null : Number(weight);
      if (division) {
        return registrationApi.updateDivision(orgId, season.id, division.id, {
          expectedVersion: division.version,
          name: name.trim(),
          basis,
          rangeFrom: Number(rangeFrom),
          rangeTo: Number(rangeTo),
          weightLimitLb,
          placeLimit,
        });
      }
      return registrationApi.addDivision(
        orgId,
        season.id,
        divisionCreateBody({
          id: newId(),
          name,
          basis,
          rangeFrom: Number(rangeFrom),
          rangeTo: Number(rangeTo),
          weightLimitLb,
          placeLimit,
        }),
      );
    },
    onSuccess: () => onSaved(),
    onError: (error) => {
      if (error instanceof Error && error.message === "cap") {
        setFieldError(`Cap must be ${PLACE_LIMIT_MIN} to ${PLACE_LIMIT_MAX}, or empty.`);
        return;
      }
      const mapped = mapSetupFailure(error);
      if (mapped.kind === "validation") setFieldError("Check the division fields.");
      onFail(error);
    },
  });

  return (
    <Drawer
      open={open}
      className="regdrawer"
      kicker="Divisions"
      title={division ? "Edit division" : "Add Division"}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-blue"
          disabled={!name.trim() || save.isPending}
          onClick={() => {
            setFieldError(null);
            save.mutate();
          }}
        >
          Save division
        </button>
      }
    >
      <label className="regfield">
        Division name
        <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="regfield">
        Basis
        <select
          className="input"
          value={basis}
          onChange={(event) => setBasis(event.target.value as DivisionBasis)}
        >
          {DIVISION_BASES.map((item) => (
            <option key={item} value={item}>
              {basisLabel(item)}
            </option>
          ))}
        </select>
      </label>
      <label className="regfield">
        From
        <input
          className="input"
          inputMode="numeric"
          value={rangeFrom}
          onChange={(event) => setRangeFrom(event.target.value)}
        />
      </label>
      <label className="regfield">
        To
        <input
          className="input"
          inputMode="numeric"
          value={rangeTo}
          onChange={(event) => setRangeTo(event.target.value)}
        />
      </label>
      <label className="regfield">
        Weight limit (lb)
        <input
          className="input"
          inputMode="numeric"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
        />
      </label>
      <label className="regfield">
        Place cap
        <input
          className="input"
          inputMode="numeric"
          value={cap}
          onChange={(event) => setCap(event.target.value)}
        />
      </label>
      {fieldError ? (
        <p className="regerror" role="alert">
          {fieldError}
        </p>
      ) : null}
    </Drawer>
  );
}

function WaiverDrawer({
  open,
  orgId,
  seasonId,
  kind,
  current,
  onClose,
  onSaved,
  onFail,
}: {
  open: boolean;
  orgId: string;
  seasonId: string;
  kind: WaiverKind | null;
  current: SeasonWaivers["waivers"][number] | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onFail: (error: unknown) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [childSigns, setChildSigns] = useState(
    current?.childSigns ?? (kind ? CHILD_SIGNS_AT_FIRST.has(kind) : false),
  );
  const [amount, setAmount] = useState(feeInputFromCents(current?.amountCents ?? null));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const canAssign = Boolean(current) || WAIVER_UPLOAD_ENABLED;

  const save = useMutation({
    mutationFn: async () => {
      if (!kind) throw new Error("kind");
      let fileId = current?.fileId ?? null;
      if (file) {
        const uploaded = await uploadWaiverPdf(orgId, file.name, await file.arrayBuffer());
        fileId = uploaded.fileId;
      }
      if (!fileId) throw new Error("file");
      let amountCents: number | null = null;
      if (kind === "equipment") {
        const parsed = feeAmountFromInput(amount);
        if (
          !parsed.ok ||
          parsed.cents === null ||
          parsed.cents < EQUIPMENT_MIN_CENTS ||
          parsed.cents > EQUIPMENT_MAX_CENTS
        ) {
          throw new Error("amount");
        }
        amountCents = parsed.cents;
      }
      return registrationApi.setWaiver(
        orgId,
        seasonId,
        kind,
        waiverSetBody({
          kind,
          expectedVersion: current?.version ?? 0,
          fileId,
          childSigns,
          amountCents,
        }),
      );
    },
    onSuccess: () => onSaved(),
    onError: (error) => {
      if (error instanceof Error && error.message === "file") {
        setFieldError(
          WAIVER_UPLOAD_ENABLED
            ? "Choose a PDF to upload."
            : "This kind has no PDF assigned. Uploading a PDF from the browser is not available.",
        );
        return;
      }
      if (error instanceof Error && error.message === "amount") {
        setFieldError("Enter the equipment amount.");
        return;
      }
      onFail(error);
    },
  });

  return (
    <Drawer
      open={open}
      className="regdrawer"
      kicker="Waivers"
      title={kind ? PAPER[kind] : "Waiver"}
      sub={
        WAIVER_UPLOAD_ENABLED
          ? "Upload a PDF, then assign it to this kind."
          : current
            ? `Assigned PDF: ${current.name}. Uploading a replacement from the browser is not available.`
            : "Uploading a PDF from the browser is not available."
      }
      onClose={onClose}
      footer={
        canAssign ? (
          <button
            type="button"
            className="btn btn-blue"
            disabled={save.isPending}
            onClick={() => {
              setFieldError(null);
              save.mutate();
            }}
          >
            Save waiver
          </button>
        ) : null
      }
    >
      {WAIVER_UPLOAD_ENABLED ? (
        <label className="regfield">
          PDF
          <input
            className="input"
            type="file"
            accept="application/pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>
      ) : current ? (
        <p className="regmeta">
          The assigned PDF stays the same. You can change the settings below.
        </p>
      ) : (
        <p className="regerror" role="status">
          PDF upload unavailable. This kind cannot be assigned until a PDF can be uploaded from the
          browser.
        </p>
      )}
      <label className="regcheck">
        <input
          type="checkbox"
          checked={childSigns}
          disabled={!canAssign}
          onChange={(event) => setChildSigns(event.target.checked)}
        />
        Child signs this waiver
      </label>
      {kind === "equipment" ? (
        <label className="regfield">
          Equipment amount
          <input
            className="input"
            value={amount}
            disabled={!canAssign}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
      ) : null}
      {fieldError ? (
        <p className="regerror" role="alert">
          {fieldError}
        </p>
      ) : null}
    </Drawer>
  );
}
