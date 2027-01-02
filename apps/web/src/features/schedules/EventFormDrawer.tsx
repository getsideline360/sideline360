"use client";

import { isApiError } from "@sm/api-client";
import type { EventDetail, EventKind, HomeAway, SeasonSchedule, Weekday } from "@sm/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Drawer } from "@/ui/Drawer";
import { Icon } from "@/ui/icons";
import { useToast } from "@/ui/Toast";
import { addEvents, changeEvent, fetchEventForm, previewPractices } from "./api";
import { useScheduleDrawerChrome } from "./drawerChrome";
import {
  failureMessage,
  fieldError,
  mapScheduleFailure,
  previewSentence,
  teamsForDivision,
} from "./view";

const DAYS: { id: Weekday; label: string }[] = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 7, label: "Sun" },
];

type FormMode = "add" | "edit" | "reschedule";

export function EventFormDrawer({
  open,
  mode,
  orgId,
  seasonId,
  schedule,
  seasonStart,
  preferredTeamId,
  detail,
  onClose,
}: {
  open: boolean;
  mode: FormMode;
  orgId: string;
  seasonId: string;
  schedule: SeasonSchedule | undefined;
  seasonStart: string | null;
  preferredTeamId: string | null;
  detail: EventDetail | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  useScheduleDrawerChrome(open);
  const teams = useMemo(
    () => (schedule ? teamsForDivision(schedule, null).filter((team) => !team.archived) : []),
    [schedule],
  );
  const firstTeamId = teams[0]?.id ?? "";
  const [kind, setKind] = useState<EventKind>("practice");
  const [divisionId, setDivisionId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("19:30");
  const [arriveTime, setArriveTime] = useState("17:30");
  const [location, setLocation] = useState("");
  const [opponent, setOpponent] = useState("");
  const [homeAway, setHomeAway] = useState<HomeAway>("home");
  const [notes, setNotes] = useState("");
  const [repeat, setRepeat] = useState(false);
  const [untilDate, setUntilDate] = useState("");
  const [weekdays, setWeekdays] = useState<Weekday[]>([2, 4]);
  const [addId, setAddId] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setAddId(crypto.randomUUID());
    if (detail && mode !== "add") {
      setKind(detail.event.kind);
      setDivisionId(detail.division.id);
      setTeamId(detail.team.id);
      setDate(detail.event.date);
      setStartTime(detail.event.startTime);
      setEndTime(detail.event.endTime);
      setArriveTime(detail.event.arriveTime ?? "");
      setLocation(detail.event.location);
      setOpponent(detail.event.opponent ?? "");
      setHomeAway(detail.event.homeAway ?? "home");
      setNotes(detail.event.notes ?? "");
      setRepeat(false);
      return;
    }
    setKind("practice");
    const preferred = preferredTeamId
      ? teams.find((team) => team.id === preferredTeamId)
      : undefined;
    const first = preferred ?? teams.find((team) => team.id === firstTeamId);
    setDivisionId(first?.divisionId ?? "");
    setTeamId(first?.id ?? "");
    const today = schedule?.today ?? "";
    setDate(seasonStart && today && today < seasonStart ? seasonStart : today);
    setStartTime("18:00");
    setEndTime("19:30");
    setArriveTime("17:30");
    setLocation("");
    setOpponent("");
    setHomeAway("home");
    setNotes("");
    setRepeat(false);
    setUntilDate("");
    setWeekdays([2, 4]);
  }, [open, mode, detail, schedule?.today, seasonStart, firstTeamId, teams, preferredTeamId]);

  const divisionTeams = useMemo(
    () =>
      schedule
        ? teamsForDivision(schedule, divisionId || null).filter((team) => !team.archived)
        : [],
    [schedule, divisionId],
  );

  const form = useQuery({
    queryKey: ["event-form", orgId, seasonId, teamId],
    enabled: open && Boolean(teamId) && mode === "add",
    queryFn: () => fetchEventForm(orgId, seasonId, teamId),
  });

  useEffect(() => {
    if (form.data?.locations[0] && !location) setLocation(form.data.locations[0]);
  }, [form.data, location]);

  const preview = useQuery({
    queryKey: ["practice-preview", orgId, seasonId, teamId, date, untilDate, weekdays],
    enabled:
      open &&
      mode === "add" &&
      kind === "practice" &&
      repeat &&
      Boolean(teamId && date && untilDate),
    queryFn: () =>
      previewPractices(orgId, seasonId, teamId, {
        firstDate: date,
        untilDate,
        weekdays,
      }),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!teamId) throw new Error("Pick a team.");
      if (!date) throw new Error("Pick a date.");
      if (mode !== "reschedule" && !location.trim()) throw new Error("Enter a location.");
      if (mode === "add" && kind === "game" && !opponent.trim()) {
        throw new Error("Enter an opponent.");
      }
      if (mode === "add" && repeat && (!untilDate || weekdays.length === 0)) {
        throw new Error("Pick the days and the until date for repeating practices.");
      }
      if (mode === "add") {
        return addEvents(orgId, seasonId, teamId, {
          addId,
          kind,
          ...(repeat ? {} : { date }),
          startTime,
          endTime,
          arriveTime: arriveTime || null,
          location: location.trim(),
          ...(kind === "game" ? { opponent: opponent.trim(), homeAway } : {}),
          notes: notes.trim() ? notes.trim() : null,
          repeat: repeat ? { firstDate: date, untilDate, weekdays } : null,
        });
      }
      if (!detail) throw new Error("missing event");
      if (detail.event.kind === "game" && mode !== "reschedule" && !opponent.trim()) {
        throw new Error("Enter an opponent.");
      }
      const patch =
        mode === "reschedule"
          ? { date, startTime, endTime, arriveTime: arriveTime || null }
          : {
              date,
              startTime,
              endTime,
              arriveTime: arriveTime || null,
              location: location.trim(),
              notes: notes.trim() ? notes.trim() : null,
              ...(detail.event.kind === "game" ? { opponent: opponent.trim(), homeAway } : {}),
            };
      return changeEvent(orgId, seasonId, detail.team.id, detail.event.id, {
        expectedVersion: detail.event.version,
        patch,
      });
    },
    onSuccess: async () => {
      toast(mode === "add" ? "Event saved" : "Schedule saved");
      await queryClient.invalidateQueries({ queryKey: ["season-schedule", orgId, seasonId] });
      await queryClient.invalidateQueries({ queryKey: ["event-detail", orgId, seasonId] });
      onClose();
    },
    onError: (error) => {
      if (error instanceof Error && !isApiError(error) && error.message) {
        setFormError(error.message);
        return;
      }
      setFormError(failureMessage(mapScheduleFailure(error), error));
    },
  });

  const fields = isApiError(save.error) ? save.error.fields : undefined;
  const title = mode === "add" ? "Add Event" : mode === "reschedule" ? "Reschedule" : "Edit Event";
  const canAddGame = form.data?.can.addGame ?? true;
  const canAddPractice = form.data?.can.addPractice ?? true;

  return (
    <>
      {/* TODO after 211 PR 2: className="regdrawer" */}
      <Drawer
        open={open}
        kicker={mode === "add" ? "Schedules · New event" : "Schedule · Event details"}
        title={title}
        sub={mode === "add" ? "Create a game or practice" : detail ? detail.team.name : undefined}
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-blue"
              disabled={save.isPending || !teamId}
              onClick={() => save.mutate()}
            >
              Save
            </button>
          </>
        }
      >
        <form
          className="schedform"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          {mode === "add" ? (
            <>
              <div>
                <div className="lbl">Event Type</div>
                <div className="schedkinds">
                  <button
                    type="button"
                    className={kind === "game" ? "on" : ""}
                    disabled={!canAddGame}
                    onClick={() => {
                      setKind("game");
                      setRepeat(false);
                    }}
                  >
                    <i className="dot game" />
                    Game
                  </button>
                  <button
                    type="button"
                    className={kind === "practice" ? "on" : ""}
                    disabled={!canAddPractice}
                    onClick={() => setKind("practice")}
                  >
                    <i className="dot practice" />
                    Practice
                  </button>
                </div>
              </div>
              <div>
                <div className="lbl">Apply To</div>
                <div className="schedapply">
                  <button type="button" className="on" aria-pressed="true">
                    <span className="schedapplytitle">
                      <i className="radio" /> A Team
                    </span>
                    <span className="schedapplysub">One team’s schedule</span>
                  </button>
                </div>
              </div>
              <div className="row2">
                <label>
                  Team
                  <select
                    className="input"
                    value={teamId}
                    onChange={(event) => {
                      const next = event.target.value;
                      setTeamId(next);
                      const team = teams.find((item) => item.id === next);
                      if (team) setDivisionId(team.divisionId);
                    }}
                  >
                    {divisionTeams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Division
                  <select
                    className="input"
                    value={divisionId}
                    onChange={(event) => {
                      const next = event.target.value;
                      setDivisionId(next);
                      const first = schedule
                        ? teamsForDivision(schedule, next).find((team) => !team.archived)
                        : undefined;
                      setTeamId(first?.id ?? "");
                    }}
                  >
                    {(schedule?.divisions ?? []).map((division) => (
                      <option key={division.id} value={division.id}>
                        {division.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          ) : null}

          <div className="row2">
            <label>
              Date
              <input
                className="input"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
              {fieldError(fields, "date") ? (
                <span className="err">{fieldError(fields, "date")}</span>
              ) : null}
            </label>
            <label>
              Start Time
              <input
                className="input"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </label>
          </div>

          <div className="row2">
            <label>
              Coach Assigned Arrival Time
              <input
                className="input"
                type="time"
                value={arriveTime}
                onChange={(event) => setArriveTime(event.target.value)}
              />
            </label>
            {mode !== "reschedule" ? (
              <label>
                Location / Field
                <input
                  className="input"
                  list="sched-locations"
                  value={location}
                  maxLength={120}
                  onChange={(event) => setLocation(event.target.value)}
                />
                <datalist id="sched-locations">
                  {(form.data?.locations ?? []).map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
                {fieldError(fields, "location") ? (
                  <span className="err">{fieldError(fields, "location")}</span>
                ) : null}
              </label>
            ) : (
              <label>
                End Time
                <input
                  className="input"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
                {fieldError(fields, "endTime") ? (
                  <span className="err">{fieldError(fields, "endTime")}</span>
                ) : null}
              </label>
            )}
          </div>

          {mode !== "reschedule" ? (
            <>
              <label>
                End Time
                <input
                  className="input"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
                {fieldError(fields, "endTime") ? (
                  <span className="err">{fieldError(fields, "endTime")}</span>
                ) : null}
              </label>
              {kind === "game" ? (
                <div className="row2">
                  <label>
                    Home / Away
                    <select
                      className="input"
                      value={homeAway}
                      onChange={(event) => setHomeAway(event.target.value as HomeAway)}
                    >
                      <option value="home">Home</option>
                      <option value="away">Away</option>
                    </select>
                  </label>
                  <label>
                    Opponent
                    <input
                      className="input"
                      value={opponent}
                      maxLength={60}
                      onChange={(event) => setOpponent(event.target.value)}
                    />
                    {fieldError(fields, "opponent") ? (
                      <span className="err">{fieldError(fields, "opponent")}</span>
                    ) : null}
                  </label>
                </div>
              ) : null}
              <label>
                Notes
                <textarea
                  className="input"
                  rows={3}
                  value={notes}
                  maxLength={500}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>
            </>
          ) : null}

          {mode === "add" && kind === "practice" ? (
            <div className="schedrepeatcard">
              <div className="schedrepeat">
                <div>
                  <div className="schedrepeattitle">
                    <Icon name="calendar" size={14} />
                    Repeat Weekly
                  </div>
                  <p>For weekly practices · repeats on the same day each week</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={repeat}
                  aria-label="Repeat Weekly"
                  className={repeat ? "schedswitch on" : "schedswitch"}
                  onClick={() => setRepeat((current) => !current)}
                >
                  <span className="schedknob" />
                </button>
              </div>
              {repeat ? (
                <div className="schedrepeatfields">
                  <label>
                    Until
                    <input
                      className="input"
                      type="date"
                      value={untilDate}
                      onChange={(event) => setUntilDate(event.target.value)}
                    />
                  </label>
                  <fieldset className="scheddays">
                    <legend className="sr-only">Repeat days</legend>
                    {DAYS.map((day) => (
                      <button
                        key={day.id}
                        type="button"
                        className={weekdays.includes(day.id) ? "on" : ""}
                        aria-pressed={weekdays.includes(day.id)}
                        onClick={() =>
                          setWeekdays((current) =>
                            current.includes(day.id)
                              ? current.filter((item) => item !== day.id)
                              : [...current, day.id],
                          )
                        }
                      >
                        {day.label}
                      </button>
                    ))}
                  </fieldset>
                  {preview.data ? (
                    <p>
                      {previewSentence(
                        preview.data.issue,
                        preview.data.count,
                        preview.data.firstDate,
                        preview.data.lastDate,
                      )}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {formError ? (
            <p className="err" role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      </Drawer>
    </>
  );
}
