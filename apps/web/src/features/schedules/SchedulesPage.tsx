"use client";

import type { EventDetail, SeasonScheduleRow } from "@sm/contracts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { PortalChrome } from "@/components/AppFrame";
import { DateTile, Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import { fetchSeasonSchedule } from "./api";
import { EventDrawer } from "./EventDrawer";
import { EventFormDrawer } from "./EventFormDrawer";
import {
  arriveChip,
  cancelledChip,
  changedChip,
  countsLine,
  type DatesFilter,
  failureMessage,
  filterByKind,
  groupByDate,
  type KindFilter,
  kindCounts,
  kindPill,
  mapScheduleFailure,
  monthTick,
  rowDetail,
  rowTitle,
  rowTone,
  teamsForDivision,
} from "./view";
import "./schedules.css";

export function SchedulesPage({ portal }: { portal: PortalChrome }) {
  const season = portal.seasons.find((item) => item.id === portal.seasonId) ?? null;
  const [kind, setKind] = useState<KindFilter>("all");
  const [divisionId, setDivisionId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [dates, setDates] = useState<DatesFilter>("season");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [pages, setPages] = useState<SeasonScheduleRow[]>([]);
  const [selected, setSelected] = useState<SeasonScheduleRow | null>(null);
  const [form, setForm] = useState<"add" | "edit" | "reschedule" | null>(null);
  const [formDetail, setFormDetail] = useState<EventDetail | null>(null);

  const query = useQuery({
    queryKey: [
      "season-schedule",
      portal.orgId,
      portal.seasonId,
      divisionId,
      teamId,
      dates,
      cursor ?? "",
    ],
    enabled: Boolean(portal.seasonId),
    queryFn: () =>
      fetchSeasonSchedule(portal.orgId, portal.seasonId as string, {
        ...(divisionId ? { divisionId } : {}),
        ...(teamId ? { teamId } : {}),
        past: dates === "past",
        ...(cursor ? { cursor } : {}),
      }),
    placeholderData: keepPreviousData,
  });

  const schedule = query.data;
  const loaded = useMemo(() => {
    const incoming = schedule?.items ?? [];
    const merged = cursor ? [...pages, ...incoming] : incoming;
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [schedule?.items, pages, cursor]);
  const items = useMemo(() => filterByKind(loaded, kind), [loaded, kind]);

  const groups = groupByDate(items, season?.startDate ?? null);
  const counts = kindCounts(loaded);
  const failure = query.error ? mapScheduleFailure(query.error) : null;
  const teams = schedule ? teamsForDivision(schedule, divisionId || null) : [];

  if (!portal.seasonId) {
    return (
      <div className="schedpage">
        <Header portal={portal} onAdd={() => undefined} canAdd={false} />
        <div className="card stubcard">
          <div className="portalstate">
            <h2>No season yet</h2>
            <p>Add a season before building the schedule.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="schedpage">
      <Header
        portal={portal}
        canAdd={season?.status !== "ended"}
        onAdd={() => {
          setFormDetail(null);
          setForm("add");
        }}
      />

      <div className="schedtoolbar">
        <div className="schedtabrow">
          <div className="schedtabs" role="tablist" aria-label="Event type">
            <Tab
              current={kind}
              id="all"
              icon="calendar"
              label="All Events"
              count={counts.all}
              onPick={setKind}
            />
            <Tab
              current={kind}
              id="game"
              icon="trophy"
              label="Games"
              count={counts.games}
              onPick={setKind}
            />
            <Tab
              current={kind}
              id="practice"
              icon="whistle"
              label="Practices"
              count={counts.practices}
              onPick={setKind}
            />
          </div>
          <p className="schedgroupnote">All games and practices · grouped by date</p>
        </div>
        <div className="schedfilterrow">
          <div className="schedfilters">
            <label className="schedfilter">
              <span>Division:</span>
              <select
                aria-label="Division"
                value={divisionId}
                onChange={(event) => {
                  setDivisionId(event.target.value);
                  setTeamId("");
                  setCursor(undefined);
                  setPages([]);
                }}
              >
                <option value="">All Divisions</option>
                {(schedule?.divisions ?? []).map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="schedfilter">
              <span>Team:</span>
              <select
                aria-label="Team"
                value={teamId}
                onChange={(event) => {
                  setTeamId(event.target.value);
                  setCursor(undefined);
                  setPages([]);
                }}
              >
                <option value="">All Teams</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="schedfilter">
              <span>Dates:</span>
              <select
                aria-label="Dates"
                value={dates}
                onChange={(event) => {
                  setDates(event.target.value as DatesFilter);
                  setCursor(undefined);
                  setPages([]);
                }}
              >
                <option value="season">Full Season</option>
                <option value="past">Show past</option>
              </select>
            </label>
          </div>
          <fieldset className="schedlegend">
            <legend className="sr-only">Legend</legend>
            <span className="home">
              <i /> Home Game
            </span>
            <span className="away">
              <i /> Away Game
            </span>
            <span className="practice">
              <i /> Practice
            </span>
            <span className="league">
              <i /> League Date
            </span>
          </fieldset>
        </div>
      </div>

      {schedule ? <p className="schedcounts">{countsLine(schedule)}</p> : null}

      {query.isPending && !schedule ? (
        <div className="card stubcard">
          <div className="portalstate" role="status">
            <h2>Loading schedule</h2>
          </div>
        </div>
      ) : null}

      {failure ? (
        <div className="card stubcard">
          <div className="portalstate" role="alert">
            <h2>{failure === "denied" ? "No access" : "Could not load this page"}</h2>
            <p>{failureMessage(failure, query.error)}</p>
            {failure !== "denied" ? (
              <button type="button" className="btn btn-ghost" onClick={() => void query.refetch()}>
                Retry
              </button>
            ) : (
              <p>
                <a href="/">Back to Home</a>
              </p>
            )}
          </div>
        </div>
      ) : null}

      {schedule && items.length === 0 && !query.isPending ? (
        <div className="card stubcard">
          <div className="portalstate">
            <h2>
              {kind === "all" && !divisionId && !teamId
                ? "Nothing on the schedule yet"
                : "No events match these filters."}
            </h2>
            <p>Games and practices show up here once they’re added.</p>
          </div>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="schedlist">
          {groups.map((group) => (
            <section key={group.date} className="schedgroup">
              <div className="schedgrouphead">
                <span>{group.heading}</span>
                {group.preSeason ? <span className="schedpre">Before teams are formed</span> : null}
              </div>
              {group.items.map((row) => {
                const tick = monthTick(row.date);
                const tone = rowTone(row);
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`card schedrow${selected?.id === row.id ? " on" : ""}${group.preSeason ? " preseason" : ""}`}
                    data-event-id={row.id}
                    onClick={() => setSelected(row)}
                  >
                    <span
                      className={`schedbar ${group.preSeason ? "preseason" : tone}`}
                      aria-hidden="true"
                    />
                    <DateTile
                      month={tick.month}
                      day={tick.day}
                      tone={group.preSeason ? "preseason" : tone}
                    />
                    <span className="schedcopy">
                      <h2>
                        {rowTitle(row)}
                        <span className={`kindpill ${tone}`}>{kindPill(row)}</span>
                      </h2>
                      <div className="meta">{rowDetail(row)}</div>
                      <span className="schedchips">
                        {arriveChip(row.arriveTime) ? (
                          <span className="schedchip arrive">{arriveChip(row.arriveTime)}</span>
                        ) : null}
                        {cancelledChip(row) ? (
                          <span className="schedchip cancel">{cancelledChip(row)}</span>
                        ) : null}
                        {changedChip(row) ? (
                          <span className="schedchip changed">{changedChip(row)}</span>
                        ) : null}
                      </span>
                    </span>
                    <Icon name="chevron" size={16} />
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="schedmore">
          <span>
            Showing {items.length} event{items.length === 1 ? "" : "s"} · click an event row to open
            its details
          </span>
          {schedule?.nextCursor ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setPages((current) => [...(cursor ? current : []), ...(schedule.items ?? [])]);
                setCursor(schedule.nextCursor ?? undefined);
              }}
            >
              Load more
            </button>
          ) : null}
        </div>
      ) : schedule?.nextCursor ? (
        <div className="schedmore">
          <span>More events are available.</span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setPages((current) => [...(cursor ? current : []), ...(schedule.items ?? [])]);
              setCursor(schedule.nextCursor ?? undefined);
            }}
          >
            Load more
          </button>
        </div>
      ) : null}

      <EventDrawer
        open={Boolean(selected) && form !== "edit" && form !== "reschedule"}
        orgId={portal.orgId}
        seasonId={portal.seasonId}
        teamId={selected?.team.id ?? null}
        eventId={selected?.id ?? null}
        onClose={() => setSelected(null)}
        onEdit={(detail) => {
          setFormDetail(detail);
          setForm("edit");
        }}
        onReschedule={(detail) => {
          setFormDetail(detail);
          setForm("reschedule");
        }}
      />

      <EventFormDrawer
        open={form !== null}
        mode={form ?? "add"}
        orgId={portal.orgId}
        seasonId={portal.seasonId}
        schedule={schedule}
        seasonStart={season?.startDate ?? null}
        preferredTeamId={teamId || null}
        detail={formDetail}
        onClose={() => {
          const keepEvent = form === "edit" || form === "reschedule";
          setForm(null);
          setFormDetail(null);
          if (!keepEvent) setSelected(null);
          setCursor(undefined);
          setPages([]);
        }}
      />
    </div>
  );
}

function Header({
  portal,
  onAdd,
  canAdd,
}: {
  portal: PortalChrome;
  onAdd: () => void;
  canAdd: boolean;
}) {
  return (
    <AdminPageHead
      kicker={portal.seasonName ? `${portal.orgName} · ${portal.seasonName}` : portal.orgName}
      title="Schedules & Venues"
      sub="Plan games and practices for every division and team"
      actions={
        canAdd ? (
          <button type="button" className="btn btn-blue" onClick={onAdd}>
            <Icon name="plus" size={16} /> Add Event
          </button>
        ) : null
      }
    />
  );
}

function Tab({
  current,
  id,
  icon,
  label,
  count,
  onPick,
}: {
  current: KindFilter;
  id: KindFilter;
  icon: string;
  label: string;
  count: number;
  onPick: (value: KindFilter) => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={current === id}
      className={current === id ? "on" : ""}
      onClick={() => onPick(id)}
    >
      <Icon name={icon} size={14} />
      {label}
      <span className="schedcount">{count} loaded</span>
    </button>
  );
}
