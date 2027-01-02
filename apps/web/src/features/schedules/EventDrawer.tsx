"use client";

import { isApiError } from "@sm/api-client";
import type { CancelReason, EventDetail, TeamEventAnswers } from "@sm/contracts";
import { dayLabel, timeLabel } from "@sm/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Drawer } from "@/ui/Drawer";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { cancelEvent, deleteEvent, fetchEventAnswers, fetchEventDetail } from "./api";
import { useScheduleDrawerChrome } from "./drawerChrome";
import {
  cancelReasonLabel,
  changedWasLabel,
  durationLine,
  eventDrawerTitle,
  eventKicker,
  failureMessage,
  historyLine,
  mapScheduleFailure,
} from "./view";

const REASONS: CancelReason[] = ["weather", "lightning", "heat", "field_closed", "other"];

export function EventDrawer({
  open,
  orgId,
  seasonId,
  teamId,
  eventId,
  onClose,
  onEdit,
  onReschedule,
}: {
  open: boolean;
  orgId: string;
  seasonId: string;
  teamId: string | null;
  eventId: string | null;
  onClose: () => void;
  onEdit: (detail: EventDetail) => void;
  onReschedule: (detail: EventDetail) => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  useScheduleDrawerChrome(open);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reason, setReason] = useState<CancelReason>("weather");
  const [reasonText, setReasonText] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ["event-detail", orgId, seasonId, teamId, eventId],
    enabled: open && Boolean(teamId && eventId),
    queryFn: () => fetchEventDetail(orgId, seasonId, teamId as string, eventId as string),
  });

  const answers = useQuery({
    queryKey: ["event-answers", orgId, seasonId, teamId, eventId],
    enabled: open && Boolean(teamId && eventId) && detail.isSuccess,
    queryFn: () => fetchEventAnswers(orgId, seasonId, teamId as string, eventId as string),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["season-schedule", orgId, seasonId] });
    await queryClient.invalidateQueries({ queryKey: ["event-detail", orgId, seasonId] });
  };

  const cancel = useMutation({
    mutationFn: () => {
      if (!detail.data || !teamId || !eventId) throw new Error("missing event");
      return cancelEvent(orgId, seasonId, teamId, eventId, {
        expectedVersion: detail.data.event.version,
        reason,
        reasonText: reason === "other" ? reasonText.trim() || null : null,
      });
    },
    onSuccess: async () => {
      setCancelOpen(false);
      toast("Event cancelled");
      await refresh();
      onClose();
    },
    onError: (error) => setActionError(failureMessage(mapScheduleFailure(error), error)),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!detail.data || !teamId || !eventId) throw new Error("missing event");
      return deleteEvent(orgId, seasonId, teamId, eventId, detail.data.event.version);
    },
    onSuccess: async () => {
      setDeleteOpen(false);
      toast("Event deleted");
      await refresh();
      onClose();
    },
    onError: (error) => setActionError(failureMessage(mapScheduleFailure(error), error)),
  });

  const data = detail.data;
  const failure = detail.error ? mapScheduleFailure(detail.error) : null;

  return (
    <>
      {/* TODO after 211 PR 2: className="regdrawer" */}
      <Drawer
        open={open}
        kicker={
          data ? eventKicker(data.event.kind, data.event.homeAway) : "Schedule · Event details"
        }
        title={data ? eventDrawerTitle(data) : "Event"}
        sub={
          data ? (
            <>
              <span
                className={`kindpill ${data.event.kind === "practice" ? "practice" : data.event.homeAway === "away" ? "away" : "home"}`}
              >
                {data.event.kind === "practice"
                  ? "Practice"
                  : data.event.homeAway === "away"
                    ? "Away"
                    : "Home"}
              </span>{" "}
              {dayLabel(data.event.date)} · {timeLabel(data.event.startTime)} · {data.team.name}
            </>
          ) : null
        }
        onClose={onClose}
      >
        {detail.isPending ? <p role="status">Loading event</p> : null}
        {failure ? (
          <div role="alert">
            <p>{failureMessage(failure, detail.error)}</p>
            <button type="button" className="btn btn-ghost" onClick={() => void detail.refetch()}>
              Retry
            </button>
          </div>
        ) : null}
        {data ? (
          <>
            <div className="schedeventactions">
              <div className="schedactions">
                {data.can.edit ? (
                  <button type="button" className="btn btn-ghost" onClick={() => onEdit(data)}>
                    Edit
                  </button>
                ) : null}
                {data.can.edit ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onReschedule(data)}
                  >
                    Reschedule
                  </button>
                ) : null}
                {data.can.delete ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setActionError(null);
                      setDeleteOpen(true);
                    }}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
              {data.can.cancel ? (
                <button
                  type="button"
                  className="btn schedcancel"
                  onClick={() => {
                    setActionError(null);
                    setCancelOpen(true);
                  }}
                >
                  Cancel Event
                </button>
              ) : null}
            </div>
            <EventDetails
              detail={data}
              answers={answers.data}
              answersError={answers.error}
              onRetryAnswers={() => void answers.refetch()}
            />
          </>
        ) : null}
        {actionError ? (
          <p className="err" role="alert">
            {actionError}
          </p>
        ) : null}
      </Drawer>

      <Modal
        open={cancelOpen}
        title="Cancel this event?"
        kicker="Schedules"
        onClose={() => setCancelOpen(false)}
        footer={
          <div className="schedactions">
            <button type="button" className="btn btn-ghost" onClick={() => setCancelOpen(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={cancel.isPending || (reason === "other" && reasonText.trim() === "")}
              onClick={() => cancel.mutate()}
            >
              Cancel event
            </button>
          </div>
        }
      >
        <p>Families on this team will be told.</p>
        {data?.withinDay ? <p>Urgent: it’s within 24 hours.</p> : null}
        {data?.audience ? (
          <p>
            This notice goes to the families of {data.audience.playerCount} players and{" "}
            {data.audience.coachCount} coaches.
          </p>
        ) : null}
        <label className="lbl">
          Reason
          <select
            className="input"
            value={reason}
            onChange={(event) => setReason(event.target.value as CancelReason)}
          >
            {REASONS.map((item) => (
              <option key={item} value={item}>
                {cancelReasonLabel(item)}
              </option>
            ))}
          </select>
        </label>
        {reason === "other" ? (
          <label className="lbl">
            Other reason
            <input
              className="input"
              value={reasonText}
              maxLength={60}
              onChange={(event) => setReasonText(event.target.value)}
            />
          </label>
        ) : null}
        {actionError ? <p role="alert">{actionError}</p> : null}
      </Modal>

      <Modal
        open={deleteOpen}
        title="Delete this event?"
        kicker="Schedules"
        onClose={() => setDeleteOpen(false)}
        footer={
          <div className="schedactions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Delete
            </button>
          </div>
        }
      >
        <p>
          {data?.event.cancelled
            ? "It’s already cancelled, so no one will be told."
            : "Use this for an event added by mistake. Families will be told it’s off the schedule."}
        </p>
        {isApiError(remove.error) ? (
          <p role="alert">{failureMessage(mapScheduleFailure(remove.error), remove.error)}</p>
        ) : null}
      </Modal>
    </>
  );
}

function EventDetails({
  detail,
  answers,
  answersError,
  onRetryAnswers,
}: {
  detail: EventDetail;
  answers: TeamEventAnswers | undefined;
  answersError: unknown;
  onRetryAnswers: () => void;
}) {
  const event = detail.event;
  return (
    <div className="scheddetail">
      <div className="schedactions">
        {event.cancelled ? (
          <span className="schedchip cancel">
            Cancelled · {cancelReasonLabel(event.cancelled.reason)}
            {event.cancelled.reason === "other" && event.cancelled.reasonText
              ? ` · ${event.cancelled.reasonText}`
              : ""}
          </span>
        ) : null}
        {event.changed ? (
          <span className="schedchip changed">{changedWasLabel(event.changed.was)}</span>
        ) : null}
      </div>
      <section className="schedcard">
        <h3>Schedule & timing</h3>
        <div className="schedpairs">
          <Pair label="Date" value={dayLabel(event.date)} />
          <Pair label="Start time" value={timeLabel(event.startTime)} />
          <Pair
            label="Coach assigned arrival time"
            value={event.arriveTime ? timeLabel(event.arriveTime) : "None"}
          />
          <Pair label="Duration / end time" value={durationLine(event.startTime, event.endTime)} />
        </div>
      </section>
      <section className="schedcard">
        <h3>Team & venue</h3>
        <div className="schedpairs">
          <Pair label="Team" value={detail.team.name} />
          <Pair label="Division" value={detail.division.name} />
          {event.kind === "game" ? <Pair label="Opponent" value={event.opponent ?? "TBD"} /> : null}
          {event.homeAway ? (
            <Pair label="Home / Away" value={event.homeAway === "home" ? "Home" : "Away"} />
          ) : null}
          <Pair label="Location" value={event.location} />
        </div>
      </section>
      <section className="schedcard">
        <h3>Notes</h3>
        <p>{event.notes ?? "No additional notes"}</p>
      </section>
      <section className="schedcard">
        <h3>Going / not going</h3>
        {answersError ? (
          <div role="alert">
            <p>Couldn’t load answers.</p>
            <button type="button" className="btn btn-ghost" onClick={onRetryAnswers}>
              Retry
            </button>
          </div>
        ) : answers?.answers ? (
          <div className="schedanswers">
            <div>
              <strong>{answers.answers.going}</strong>
              Going
            </div>
            <div>
              <strong>{answers.answers.notGoing}</strong>
              Not going
            </div>
            <div>
              <strong>{answers.answers.noAnswer}</strong>
              No answer
            </div>
          </div>
        ) : (
          <p>Answers are not available for this event.</p>
        )}
      </section>
      <section className="schedcard">
        <h3>Change history</h3>
        {detail.history && detail.history.length > 0 ? (
          <ul className="schedhistory">
            {detail.history.map((entry) => (
              <li key={`${entry.at}-${entry.action}`}>
                {historyLine(entry)} · {dayLabel(entry.on)}
              </li>
            ))}
          </ul>
        ) : (
          <p>No changes yet.</p>
        )}
      </section>
    </div>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className="schedpair">
      <div className="lbl">{label}</div>
      <div>{value}</div>
    </div>
  );
}
