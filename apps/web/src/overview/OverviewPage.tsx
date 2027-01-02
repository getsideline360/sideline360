"use client";

import type { OrgActivityItem, OrgDetail } from "@sm/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { mapPortalFailure } from "@/lib/portal-gate";
import { Icon } from "@/ui/icons";
import { overviewActivityLine } from "./overview-activity";
import {
  fetchOverviewActivity,
  fetchOverviewOrg,
  fetchOverviewPayments,
  fetchOverviewRegistrations,
  fetchOverviewSchedule,
  fetchOverviewScheduleSummary,
  fetchOverviewSeason,
} from "./overview-api";
import { portalTabHref } from "./overview-links";
import { closeDateLabel, dateTileParts, mapOverviewView, registrationLabel } from "./overview-view";
import "./overview.css";

export function OverviewPage({ orgId, seasonId }: { orgId: string; seasonId: string | null }) {
  const router = useRouter();

  const org = useQuery({
    queryKey: ["overview-org", orgId],
    queryFn: () => fetchOverviewOrg(orgId),
    retry: false,
  });
  const activity = useQuery({
    queryKey: ["overview-activity", orgId],
    queryFn: () => fetchOverviewActivity(orgId),
    retry: false,
  });
  const season = useQuery({
    queryKey: ["overview-season", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchOverviewSeason(orgId, seasonId as string),
    retry: false,
  });
  const registrations = useQuery({
    queryKey: ["overview-registrations", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchOverviewRegistrations(orgId, seasonId as string),
    retry: false,
  });
  const payments = useQuery({
    queryKey: ["overview-payments", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchOverviewPayments(orgId, seasonId as string),
    retry: false,
  });
  const schedule = useQuery({
    queryKey: ["overview-schedule", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchOverviewSchedule(orgId, seasonId as string),
    retry: false,
  });
  const scheduleSummary = useQuery({
    queryKey: ["overview-schedule-summary", orgId, seasonId],
    enabled: Boolean(seasonId),
    queryFn: () => fetchOverviewScheduleSummary(orgId, seasonId as string),
    retry: false,
  });

  const failure =
    org.error ??
    activity.error ??
    season.error ??
    registrations.error ??
    payments.error ??
    schedule.error ??
    scheduleSummary.error;
  const mapped = failure ? mapPortalFailure(failure) : null;

  useEffect(() => {
    if (mapped === "sign-in") router.replace("/sign-in");
    if (mapped === "denied") router.replace("/denied");
  }, [mapped, router]);

  if (mapped === "sign-in" || mapped === "denied") {
    return (
      <div className="card overviewcard">
        <OverviewStatus title="Checking access" />
      </div>
    );
  }

  if (!seasonId) {
    if (org.isPending || activity.isPending) return <OverviewSkeleton />;
    if (mapped === "error") {
      return (
        <OverviewError
          onRetry={() => {
            void org.refetch();
            void activity.refetch();
          }}
        />
      );
    }
    return (
      <div className="overview">
        <div className="card overviewcard">
          <OverviewStatus
            title="No season yet"
            detail="Overview numbers appear after this club has a season."
          />
        </div>
        <div className="overviewgrid">
          {activity.data ? <ActivityCard items={activity.data.items} /> : null}
          {org.data?.staff ? <StaffCard staff={org.data.staff} /> : null}
        </div>
      </div>
    );
  }

  const pending =
    org.isPending ||
    activity.isPending ||
    season.isPending ||
    registrations.isPending ||
    payments.isPending ||
    schedule.isPending ||
    scheduleSummary.isPending;

  if (pending) return <OverviewSkeleton />;

  if (
    mapped === "error" ||
    !org.data ||
    !activity.data ||
    !season.data ||
    !registrations.data ||
    !payments.data ||
    !schedule.data ||
    !scheduleSummary.data
  ) {
    return (
      <OverviewError
        onRetry={() => {
          void org.refetch();
          void activity.refetch();
          void season.refetch();
          void registrations.refetch();
          void payments.refetch();
          void schedule.refetch();
          void scheduleSummary.refetch();
        }}
      />
    );
  }

  const view = mapOverviewView({
    org: org.data,
    season: season.data,
    registrations: registrations.data,
    payments: payments.data,
    schedule: schedule.data,
    scheduleSummary: scheduleSummary.data,
    activity: activity.data.items,
  });

  const registrationsHref = portalTabHref(orgId, "registrations");
  const schedulesHref = portalTabHref(orgId, "schedules");
  const coachesHref = portalTabHref(orgId, "coaches");

  return (
    <div className="overview">
      <div className="overviewkpis">
        <KpiCard
          label="Registered Athletes"
          value={String(view.kpis.registeredAthletes)}
          detail="Sign-ups in this season"
          href={registrationsHref}
        />
        <KpiCard
          label="Needs a division"
          value={String(view.kpis.needsDivision)}
          detail="Sign-ups waiting for a division"
          href={registrationsHref}
        />
        <KpiCard
          label="Payments"
          value={String(view.kpis.paid)}
          detail={`${view.kpis.unpaid} unpaid · ${view.kpis.refunded} refunded`}
          href={portalTabHref(orgId, "finance")}
        />
        <KpiCard
          label="No team"
          value={String(view.kpis.noTeam)}
          detail="Sign-ups with no team"
          href={registrationsHref}
        />
      </div>

      <div className="overviewgrid">
        <section className="card overviewcard">
          <header className="overviewhead">
            <div>
              <h2>Upcoming Org Schedule</h2>
              <p>
                {view.scheduleSummary.toCome} to come
                {view.scheduleSummary.cancelledToCome > 0
                  ? ` · ${view.scheduleSummary.cancelledToCome} cancelled`
                  : ""}
              </p>
            </div>
            {schedulesHref ? (
              <Link className="overviewlink" href={schedulesHref}>
                View calendar →
              </Link>
            ) : null}
          </header>
          {view.events.length === 0 ? (
            <OverviewStatus
              title="No upcoming events"
              detail="New practices and games show here."
            />
          ) : (
            <ul className="overviewlist">
              {view.events.map((event) => {
                const tile = dateTileParts(event.date);
                return (
                  <li key={event.id} className="overviewrow">
                    <span className="dt" aria-hidden="true">
                      <span className="m">{tile.month}</span>
                      <span className="d">{tile.day}</span>
                    </span>
                    <span className="overviewrowtext">
                      <strong>{event.title}</strong>
                      <span>
                        {event.startTime}
                        {event.detail ? ` · ${event.detail}` : ""}
                      </span>
                    </span>
                    <span className="pill">{event.pill}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card overviewcard">
          <header className="overviewhead">
            <div>
              <h2>Active Registrations Hub</h2>
              <p>Season sign-ups, each set up from this club</p>
            </div>
            {registrationsHref ? (
              <Link className="overviewlink" href={registrationsHref}>
                Open hub →
              </Link>
            ) : null}
          </header>
          {view.registration ? (
            <div className="overviewrow overviewhub">
              <span className="overviewicon" aria-hidden="true">
                <Icon name="registrations" size={16} />
              </span>
              <span className="overviewrowtext">
                <strong>Season registration</strong>
                <span>
                  Athlete sign-ups
                  {view.registration.closeDate
                    ? ` · closes ${closeDateLabel(view.registration.closeDate)}`
                    : ""}
                </span>
              </span>
              <span
                className={view.registration.state === "open" ? "pill overviewpill-open" : "pill"}
              >
                {registrationLabel(view.registration.state)}
              </span>
              <span className="overviewhubcountwrap">
                <strong className="overviewhubcount tabular">
                  {view.registration.registeredCount}
                </strong>
                <span>registered</span>
              </span>
              {registrationsHref ? (
                <Link className="btn btn-ghost overviewmanage" href={registrationsHref}>
                  Manage
                </Link>
              ) : null}
            </div>
          ) : (
            <OverviewStatus
              title="Registration is not set up"
              detail="Open sign-ups from the season when registration is ready."
            />
          )}
        </section>
      </div>

      <div className="overviewgrid">
        <ActivityCard items={activity.data.items} />
        {view.staff && org.data.staff ? (
          <StaffCard staff={org.data.staff} href={coachesHref} />
        ) : (
          <section className="card overviewcard">
            <header className="overviewhead">
              <div>
                <h2>Staff</h2>
                <p>Teams without a coach</p>
              </div>
            </header>
            <OverviewStatus title="Staff summary is not available" />
          </section>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  detail,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  href: string | null;
}) {
  const body = (
    <>
      <span className="overviewkpilabel">{label}</span>
      <strong className="overviewkpivalue tabular">{value}</strong>
      <span className="overviewkpidetail">{detail}</span>
      {href ? (
        <span className="overviewkpichev" aria-hidden="true">
          <Icon name="chevron" size={16} />
        </span>
      ) : null}
    </>
  );
  if (!href) return <div className="card overviewkpi">{body}</div>;
  return (
    <Link className="card overviewkpi" href={href}>
      {body}
    </Link>
  );
}

function ActivityCard({ items }: { items: readonly OrgActivityItem[] }) {
  const rows = items.slice(0, 8);
  return (
    <section className="card overviewcard">
      <header className="overviewhead">
        <div>
          <h2>Recent activity</h2>
          <p>Club actions, without child details</p>
        </div>
      </header>
      {rows.length === 0 ? (
        <OverviewStatus title="No recent activity" />
      ) : (
        <ul className="overviewlist">
          {rows.map((item) => (
            <li key={item.id} className="overviewrow">
              <span className="overviewrowtext">
                <strong>{overviewActivityLine(item)}</strong>
                <span>{whenLabel(item.at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StaffCard({
  staff,
  href,
}: {
  staff: NonNullable<OrgDetail["staff"]>;
  href?: string | null;
}) {
  return (
    <section className="card overviewcard">
      <header className="overviewhead">
        <div>
          <h2>Staff</h2>
          <p>{staff.seasonName ? `${staff.seasonName} teams` : "Club teams"}</p>
        </div>
        {href ? (
          <Link className="overviewlink" href={href}>
            View coaches →
          </Link>
        ) : null}
      </header>
      <p className="overviewstaff">
        <strong className="tabular">{staff.teamsWithout}</strong>
        {staff.teamsWithout === 1 ? " team has" : " teams have"} no coach
        {staff.teamCount > 0 ? ` · ${staff.teamCount} teams` : ""}
      </p>
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <div className="overview" role="status" aria-live="polite" aria-label="Loading overview">
      <div className="overviewkpis">
        <div className="card overviewkpi overviewskel" />
        <div className="card overviewkpi overviewskel" />
        <div className="card overviewkpi overviewskel" />
        <div className="card overviewkpi overviewskel" />
      </div>
      <div className="overviewgrid">
        <div className="card overviewcard overviewskel tall" />
        <div className="card overviewcard overviewskel tall" />
      </div>
      <div className="overviewgrid">
        <div className="card overviewcard overviewskel tall" />
        <div className="card overviewcard overviewskel tall" />
      </div>
    </div>
  );
}

function OverviewError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="card overviewcard">
      <div className="portalstate" role="alert">
        <span className="portalstateicon" aria-hidden="true">
          <Icon name="info" size={20} />
        </span>
        <h2>Could not load Overview</h2>
        <p>The request failed. Try again.</p>
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          Retry
        </button>
      </div>
    </div>
  );
}

function OverviewStatus({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="portalstate">
      <span className="portalstateicon" aria-hidden="true">
        <Icon name="clock" size={20} />
      </span>
      <h2>{title}</h2>
      {detail ? <p>{detail}</p> : null}
    </div>
  );
}

function whenLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
