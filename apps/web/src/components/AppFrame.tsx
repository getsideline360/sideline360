"use client";

import type { SeasonCard } from "@sm/contracts";
import { SPORT_LABELS } from "@sm/domain";
import type { Mode } from "@sm/theme";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { SUPPORT_MAILTO } from "@/lib/account";
import { registrationPageLabel, type ServiceStatus, seasonPickerLabel } from "@/lib/portal-shell";
import { orgInitials, PORTAL_TABS, type PortalTabSlug } from "@/lib/portal-tabs";
import { trapTab } from "@/ui/focus";
import { Icon } from "@/ui/icons";
import { ModeToggle } from "./ModeToggle";
import { SignOutButton } from "./SignOutButton";
import "@/account/account.css";

export type PortalNotice = {
  id: string;
  kind: string;
  title: string;
  when: string;
  unread: boolean;
};

export type PortalChrome = {
  orgId: string;
  orgName: string;
  leagueName: string | null;
  tab: PortalTabSlug;
  navActive?: PortalTabSlug | null;
  seasons: SeasonCard[];
  seasonId: string | null;
  seasonName: string | null;
  onSeason: (seasonId: string) => void;
  seasonsState: "loading" | "ready" | "error" | "empty";
  onRetrySeasons: () => void;
  profileName: string;
  profileRole?: string | null;
  orgs: { id: string; name: string; leagueName: string | null }[];
  notices: PortalNotice[];
  noticesState: "loading" | "ready" | "error" | "empty";
  onRetryNotices: () => void;
  onMarkAllRead: () => void;
  unreadCount: number;
  navCounts?: Partial<Record<PortalTabSlug, number>>;
  serviceStatus?: ServiceStatus;
  onRetryHealth?: () => void;
};

const KIT_NAV = [{ href: "/", label: "Home", icon: "home" }] as const;

export function AppFrame({
  mode,
  children,
  signedIn,
  portal,
  compact,
}: {
  mode: Mode;
  children: ReactNode;
  signedIn: boolean;
  portal?: PortalChrome;
  compact?: boolean;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [menu, setMenu] = useState<"season" | "profile" | "org" | "bell" | null>(null);
  const [noticeFilter, setNoticeFilter] = useState<"all" | "unread">("all");
  const panelRef = useRef<HTMLElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const closeNav = useCallback(() => setNavOpen(false), []);

  useEffect(() => {
    if (!navOpen) return;
    returnRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    panel?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNav();
      if (panel) trapTab(panel, event);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      returnRef.current?.focus();
    };
  }, [navOpen, closeNav]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    const onPointer = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-portal-menu]")) return;
      setMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [menu]);

  const selectedSeason = portal?.seasons.find((season) => season.id === portal.seasonId) ?? null;

  return (
    <div className={`app-frame${portal || compact ? " portal" : ""}`}>
      <header className="topbar">
        {signedIn && !compact ? (
          <button
            type="button"
            className="menubtn"
            aria-label="Open menu"
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            onClick={() => setNavOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>
        ) : null}
        <img className="logo" src="/logos/sideline360-lockup-on-dark.svg" alt="Sideline360" />
        {portal ? (
          <div className="orgchip">
            <span className="crest" aria-hidden="true">
              {orgInitials(portal.orgName)}
            </span>
            <span className="orgmeta">
              <span className="orgname">{portal.orgName}</span>
              <span className="orgleague">League Portal</span>
            </span>
          </div>
        ) : null}
        {signedIn ? (
          <div className="right">
            {portal ? (
              <SeasonControl
                portal={portal}
                selected={selectedSeason}
                open={menu === "season"}
                onToggle={() => setMenu(menu === "season" ? null : "season")}
                onPick={(id) => {
                  portal.onSeason(id);
                  setMenu(null);
                }}
              />
            ) : null}
            <div className="modewide">
              <ModeToggle mode={mode} />
            </div>
            {portal ? (
              <BellControl
                portal={portal}
                open={menu === "bell"}
                filter={noticeFilter}
                onFilter={setNoticeFilter}
                onToggle={() => setMenu(menu === "bell" ? null : "bell")}
              />
            ) : null}
            {portal ? (
              <ProfileControl
                portal={portal}
                open={menu === "profile" || menu === "org"}
                orgOpen={menu === "org"}
                onToggle={() => setMenu(menu === "profile" || menu === "org" ? null : "profile")}
                onOrg={() => setMenu("org")}
                onBack={() => setMenu("profile")}
              />
            ) : (
              <SignOutButton />
            )}
          </div>
        ) : null}
      </header>
      {signedIn && !compact && navOpen ? (
        <div className="navdrawer" id="mobile-nav">
          <button type="button" className="navscrim" aria-label="Close menu" onClick={closeNav} />
          <aside
            ref={panelRef}
            className="navpanel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
          >
            {portal ? (
              <>
                <div className="navhead">
                  <div>
                    <div className="k">
                      {portal.orgName}
                      {portal.profileRole ? ` · ${portal.profileRole}` : ""}
                    </div>
                    <h2>Menu</h2>
                  </div>
                  <button type="button" className="psd-x xb" aria-label="Close" onClick={closeNav}>
                    <Icon name="x" size={16} />
                  </button>
                </div>
                <ScopeCard />
                <SeasonBlock
                  portal={portal}
                  selected={selectedSeason}
                  onPick={(id) => {
                    portal.onSeason(id);
                  }}
                />
                <div className="navlbl">League administration</div>
                <PortalNav
                  orgId={portal.orgId}
                  tab={portal.navActive === undefined ? portal.tab : portal.navActive}
                  counts={portal.navCounts}
                  onNavigate={closeNav}
                />
                <div className="drawermode">
                  <ModeToggle mode={mode} />
                </div>
                <SideFoot portal={portal} />
              </>
            ) : (
              <>
                <div className="navlbl">Menu</div>
                <nav className="nav">
                  {KIT_NAV.map((item) => (
                    <a key={item.href} className="ni on" href={item.href}>
                      <Icon name={item.icon} size={16} />
                      {item.label}
                    </a>
                  ))}
                </nav>
              </>
            )}
          </aside>
        </div>
      ) : null}
      <div className={`app-body${compact ? " compact" : ""}`}>
        {signedIn && !compact ? (
          <aside className="side desktop">
            {portal ? (
              <>
                <ScopeCard />
                <div className="navlbl">League administration</div>
                <PortalNav
                  orgId={portal.orgId}
                  tab={portal.navActive === undefined ? portal.tab : portal.navActive}
                  counts={portal.navCounts}
                />
                <SideFoot portal={portal} />
              </>
            ) : (
              <>
                <div className="navlbl">Menu</div>
                <nav className="nav" aria-label="Main">
                  {KIT_NAV.map((item) => (
                    <a key={item.href} className="ni on" href={item.href}>
                      <Icon name={item.icon} size={16} />
                      {item.label}
                    </a>
                  ))}
                </nav>
              </>
            )}
          </aside>
        ) : null}
        <div className="app-main">{children}</div>
      </div>
    </div>
  );
}

function ScopeCard() {
  return (
    <div className="scopecard">
      <span className="scopeicon" aria-hidden="true">
        <Icon name="org" size={16} />
      </span>
      <span>
        <span className="scopename">Organization-wide</span>
        <span className="scopedetail">All teams, divisions & finances</span>
      </span>
    </div>
  );
}

function NeedHelp() {
  return (
    <div className="sidehelp">
      <div className="sidefoottitle">Need help?</div>
      <a className="sidefootlink" href={SUPPORT_MAILTO}>
        Contact Sideline360 Support
      </a>
    </div>
  );
}

function PortalNav({
  orgId,
  tab,
  counts,
  onNavigate,
}: {
  orgId: string;
  tab: PortalTabSlug | null;
  counts?: Partial<Record<PortalTabSlug, number>> | undefined;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <nav className="nav" aria-label="Main">
      {PORTAL_TABS.map((item) => {
        const count = counts?.[item.slug];
        return (
          <Link
            key={item.slug}
            className={`ni${item.slug === tab ? " on" : ""}`}
            href={`/orgs/${orgId}/${item.slug}`}
            aria-current={item.slug === tab ? "page" : undefined}
            {...(item.slug === "registrations" && typeof count === "number" && count > 0
              ? { "aria-label": `${item.label}, ${registrationPageLabel(count)}` }
              : {})}
            {...(onNavigate ? { onClick: onNavigate } : {})}
          >
            <Icon name={item.icon} size={16} />
            {item.label}
            {typeof count === "number" && count > 0 ? (
              <span className="navcount">{count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function SideFoot({ portal }: { portal: PortalChrome }) {
  return (
    <div className="sidefoot">
      <ServiceCard status={portal.serviceStatus ?? "checking"} onRetry={portal.onRetryHealth} />
      <NeedHelp />
    </div>
  );
}

function ServiceCard({
  status,
  onRetry,
}: {
  status: ServiceStatus;
  onRetry?: (() => void) | undefined;
}) {
  switch (status) {
    case "checking":
      return (
        <div className="synccard" role="status">
          <span className="syncdot checking" aria-hidden="true" />
          <span>
            <span className="syncname">Checking connection…</span>
          </span>
        </div>
      );
    case "online":
      return (
        <div className="synccard" role="status">
          <span className="syncdot" aria-hidden="true" />
          <span>
            <span className="syncname">Online</span>
            <span className="syncdetail">Service available</span>
          </span>
        </div>
      );
    case "unavailable":
      return (
        <div className="synccard" role="status">
          <span className="syncdot warn" aria-hidden="true" />
          <span>
            <span className="syncname">Unavailable</span>
            <span className="syncdetail">Can't reach the service</span>
          </span>
          {onRetry ? (
            <button type="button" className="syncretry" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      );
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function noticeIcon(kind: string): string {
  if (kind.includes("registration")) return "registrations";
  if (kind.includes("staff") || kind.includes("coach")) return "coaches";
  if (kind.includes("admin")) return "org";
  if (kind.includes("schedule") || kind.includes("event")) return "schedules";
  return "bell";
}

function seasonStatusLabel(status: SeasonCard["status"]): string {
  switch (status) {
    case "current":
      return "Current";
    case "upcoming":
      return "Upcoming";
    case "ended":
      return "Ended";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function SeasonControl({
  portal,
  selected,
  open,
  onToggle,
  onPick,
}: {
  portal: PortalChrome;
  selected: SeasonCard | null;
  open: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <div className="seasonctl seasonwide" data-portal-menu>
      <button
        type="button"
        className="seasonbtn"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={onToggle}
      >
        <Icon name="calendar" size={14} />
        <span>
          {selected
            ? seasonPickerLabel(selected.name)
            : `Season ${portal.seasonsState === "empty" ? "none yet" : "…"}`}
        </span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open ? <SeasonMenu portal={portal} selected={selected} onPick={onPick} /> : null}
    </div>
  );
}

function SeasonBlock({
  portal,
  selected,
  onPick,
}: {
  portal: PortalChrome;
  selected: SeasonCard | null;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="seasonblock" data-portal-menu>
      <button type="button" className="seasonbtn light" onClick={() => setOpen(!open)}>
        <Icon name="calendar" size={14} />
        <span className="seasoncopy">
          <span className="seasonlbl">Season</span>
          <strong>
            {selected ? `${selected.name} · ${SPORT_LABELS[selected.sport]}` : "No seasons yet"}
          </strong>
        </span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open ? <SeasonMenu portal={portal} selected={selected} onPick={onPick} /> : null}
    </div>
  );
}

function SeasonMenu({
  portal,
  selected,
  onPick,
}: {
  portal: PortalChrome;
  selected: SeasonCard | null;
  onPick: (id: string) => void;
}) {
  if (portal.seasonsState === "loading") {
    return (
      <div className="drop" role="status">
        Loading seasons
      </div>
    );
  }
  if (portal.seasonsState === "error") {
    return (
      <div className="drop" role="alert">
        <p>Couldn’t load seasons</p>
        <button type="button" className="btn btn-ghost" onClick={portal.onRetrySeasons}>
          Retry
        </button>
      </div>
    );
  }
  if (portal.seasonsState === "empty") {
    return <div className="drop">No seasons yet</div>;
  }
  return (
    <div className="drop" role="listbox" aria-label="Season">
      <div className="dropeyebrow">Season</div>
      {portal.seasons.map((season) => (
        <button
          key={season.id}
          type="button"
          className={`droprow${selected?.id === season.id ? " on" : ""}`}
          role="option"
          aria-selected={selected?.id === season.id}
          onClick={() => onPick(season.id)}
        >
          <Icon name="calendar" size={14} />
          <span>
            <span className="droptitle">{season.name}</span>
            <span className="dropsub">
              {SPORT_LABELS[season.sport]} · {seasonStatusLabel(season.status)}
            </span>
          </span>
          {selected?.id === season.id ? <Icon name="check" size={16} /> : null}
        </button>
      ))}
    </div>
  );
}

function BellControl({
  portal,
  open,
  filter,
  onFilter,
  onToggle,
}: {
  portal: PortalChrome;
  open: boolean;
  filter: "all" | "unread";
  onFilter: (filter: "all" | "unread") => void;
  onToggle: () => void;
}) {
  const visible =
    filter === "unread" ? portal.notices.filter((notice) => notice.unread) : portal.notices;
  return (
    <div className="bellctl" data-portal-menu>
      <button
        type="button"
        className="iconbtn"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Icon name="bell" size={18} />
        {portal.unreadCount > 0 ? <span className="badge">{portal.unreadCount}</span> : null}
      </button>
      {open ? (
        <div className="drop belldrop">
          <div className="drophead">
            <strong>Notifications</strong>
            {portal.noticesState === "ready" && portal.unreadCount > 0 ? (
              <button type="button" className="markread" onClick={portal.onMarkAllRead}>
                Mark all read
              </button>
            ) : null}
          </div>
          {portal.noticesState === "ready" ? (
            <div className="noticefilters">
              <button
                type="button"
                className={filter === "all" ? "on" : ""}
                onClick={() => onFilter("all")}
              >
                All
              </button>
              <button
                type="button"
                className={filter === "unread" ? "on" : ""}
                onClick={() => onFilter("unread")}
              >
                Unread · {portal.unreadCount}
              </button>
            </div>
          ) : null}
          {portal.noticesState === "loading" ? (
            <div className="dropstate" role="status">
              <div className="portalskeleton" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <p>Loading notifications</p>
            </div>
          ) : null}
          {portal.noticesState === "error" ? (
            <div className="dropstate" role="alert">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="info" size={18} />
              </span>
              <p>Couldn’t load notifications</p>
              <button type="button" className="btn btn-ghost" onClick={portal.onRetryNotices}>
                Retry
              </button>
            </div>
          ) : null}
          {portal.noticesState === "empty" ? (
            <div className="dropstate">
              <p>You’re all caught up</p>
            </div>
          ) : null}
          {portal.noticesState === "ready" && visible.length === 0 ? (
            <p>You’re all caught up</p>
          ) : null}
          {portal.noticesState === "ready"
            ? visible.map((notice) => (
                <div key={notice.id} className={`droprow${notice.unread ? " unread" : ""}`}>
                  <span className="noticeicon" aria-hidden="true">
                    <Icon name={noticeIcon(notice.kind)} size={16} />
                  </span>
                  <span>
                    <span className="droptitle">{notice.title}</span>
                    <span className="dropsub">{notice.when}</span>
                  </span>
                  {notice.unread ? <span className="unreaddot" aria-hidden="true" /> : null}
                </div>
              ))
            : null}
          <Link className="viewall" href={`/orgs/${portal.orgId}/notifications`}>
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function ProfileControl({
  portal,
  open,
  orgOpen,
  onToggle,
  onOrg,
  onBack,
}: {
  portal: PortalChrome;
  open: boolean;
  orgOpen: boolean;
  onToggle: () => void;
  onOrg: () => void;
  onBack: () => void;
}) {
  return (
    <div className="profctl" data-portal-menu>
      <button
        type="button"
        className="profbtn"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
      >
        <span className="avatar" aria-hidden="true">
          {orgInitials(portal.profileName)}
        </span>
        <span className="profmeta">
          <span className="profname" title={portal.profileName}>
            {portal.profileName}
          </span>
          {portal.profileRole ? <span className="profrole">{portal.profileRole}</span> : null}
        </span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open ? (
        <div className="drop profdrop" role="menu">
          {orgOpen ? (
            <>
              <button type="button" className="dropback" onClick={onBack}>
                <Icon name="chevron" size={16} />
                Switch Organization
              </button>
              {portal.orgs.map((org) => (
                <Link
                  key={org.id}
                  className={`droprow${org.id === portal.orgId ? " on" : ""}`}
                  href={`/orgs/${org.id}/overview`}
                  role="menuitem"
                >
                  <span className="crest sm" aria-hidden="true">
                    {orgInitials(org.name)}
                  </span>
                  <span>
                    <span className="droptitle">{org.name}</span>
                    {org.leagueName ? <span className="dropsub">{org.leagueName}</span> : null}
                  </span>
                  {org.id === portal.orgId ? <Icon name="check" size={16} /> : null}
                </Link>
              ))}
            </>
          ) : (
            <>
              <div className="profhead">
                <span className="avatar" aria-hidden="true">
                  {orgInitials(portal.profileName)}
                </span>
                <span>
                  <span className="droptitle">{portal.profileName}</span>
                  <span className="dropsub">Org Admin · {portal.orgName}</span>
                </span>
              </div>
              <Link className="droprow" href={`/orgs/${portal.orgId}/profile`} role="menuitem">
                <Icon name="person" size={16} />
                My Profile
              </Link>
              <button type="button" className="droprow" role="menuitem" onClick={onOrg}>
                <Icon name="org" size={16} />
                Switch Organization
                <Icon name="chevron" size={16} />
              </button>
              <Link className="droprow" href={`/orgs/${portal.orgId}/help`} role="menuitem">
                <Icon name="info" size={16} />
                Help & Support
              </Link>
              <div className="dropsign">
                <SignOutButton className="droprow" />
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
