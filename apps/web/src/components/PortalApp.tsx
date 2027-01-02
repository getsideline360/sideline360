"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { HelpPage } from "@/account/HelpPage";
import { NotificationsPage } from "@/account/NotificationsPage";
import { ProfilePage } from "@/account/ProfilePage";
import { ClubChooser } from "@/components/ClubChooser";
import { PermissionDenied } from "@/components/PermissionDenied";
import { Shell } from "@/components/Shell";
import type { AccountPage } from "@/lib/account";
import { isDevSessionActive } from "@/lib/dev-session";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";
import { noticeSentence } from "@/lib/notice-sentence";
import {
  fetchAdminOrg,
  fetchAdminOrgs,
  fetchApiReachable,
  fetchMe,
  fetchNotices,
  fetchSeasonDetail,
  markNoticeRead,
} from "@/lib/portal-api";
import { clubIdToLoad, mapPortalFailure, portalAccess } from "@/lib/portal-gate";
import {
  portalNavCounts,
  portalProfileName,
  portalProfileRole,
  registrationPageCount,
  serviceStatusFromHealth,
} from "@/lib/portal-shell";
import { isPortalTab } from "@/lib/portal-tabs";
import {
  browserClubStore,
  readRememberedClubId,
  rememberClubId,
  rememberedClubIfAllowed,
} from "@/lib/remembered-club";
import { getBrowserAccessToken } from "@/lib/supabase/browser";
import { Icon } from "@/ui/icons";
import { StateFrame } from "@/ui/States";
import { AppFrame, type PortalChrome, type PortalNotice } from "./AppFrame";

function readMode() {
  const match = document.cookie.match(new RegExp(`(?:^|; )${MODE_COOKIE}=([^;]*)`));
  return modeFromUserChoice(match?.[1]);
}

function noticeWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const delta = Date.now() - date.getTime();
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return date.toLocaleDateString();
}

export function PortalApp({
  orgId,
  tab,
  setupSeasonId,
  accountPage,
}: {
  orgId?: string;
  tab?: string;
  setupSeasonId?: string | undefined;
  accountPage?: AccountPage;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [seasonId, setSeasonId] = useState<string | null>(null);
  const [rememberedOrgId, setRememberedOrgId] = useState<string | null>(null);
  const [openingOrgId, setOpeningOrgId] = useState<string | null>(null);
  const [openErrorName, setOpenErrorName] = useState<string | null>(null);

  useEffect(() => {
    setMode(readMode());
    setRememberedOrgId(readRememberedClubId(browserClubStore()));
    void getBrowserAccessToken().then((token) => {
      if (!token && !isDevSessionActive()) router.replace("/sign-in");
      else setReady(true);
    });
  }, [router]);

  const me = useQuery({
    queryKey: ["me"],
    enabled: ready,
    queryFn: fetchMe,
    retry: false,
  });

  const orgs = useQuery({
    queryKey: ["admin-orgs"],
    enabled: ready && me.isSuccess,
    queryFn: fetchAdminOrgs,
    retry: false,
  });

  const access = orgs.data
    ? portalAccess({
        orgs: orgs.data.orgs,
        orgId: orgId ?? null,
      })
    : null;
  const allowedOrgId = clubIdToLoad(access);
  const lastUsedOrgId =
    access && (access.kind === "chooser" || access.kind === "portal")
      ? rememberedClubIfAllowed(
          rememberedOrgId,
          access.orgs.map((org) => org.id),
        )
      : null;

  const detail = useQuery({
    queryKey: ["admin-org", allowedOrgId],
    enabled: Boolean(allowedOrgId),
    queryFn: () => fetchAdminOrg(allowedOrgId as string),
    retry: false,
  });

  const detailAllowsPortal = Boolean(detail.data?.permissions.includes("staff.manage"));

  const notices = useQuery({
    queryKey: ["notices"],
    enabled: Boolean(allowedOrgId) && detail.isSuccess && detailAllowsPortal,
    queryFn: () => fetchNotices(),
    retry: false,
  });

  const health = useQuery({
    queryKey: ["healthz"],
    enabled: Boolean(allowedOrgId) && detail.isSuccess && detailAllowsPortal,
    queryFn: fetchApiReachable,
    refetchInterval: 30_000,
    retry: false,
  });

  const failure = me.error ?? orgs.error ?? (access?.kind === "portal" ? detail.error : null);
  const mapped = failure ? mapPortalFailure(failure) : null;

  useEffect(() => {
    if (!ready) return;
    if (isDevSessionActive() && !(me.data || me.error)) return;
    if (mapped === "sign-in") router.replace("/sign-in");
    if (access?.kind === "denied") router.replace("/denied");
    if (mapped === "denied" && access?.kind !== "portal") router.replace("/denied");
  }, [ready, mapped, access, router, me.data, me.error]);

  useEffect(() => {
    if (access?.kind === "portal") {
      rememberClubId(browserClubStore(), access.org.id);
    }
  }, [access]);

  useEffect(() => {
    if (access?.kind === "portal" && !orgId) {
      router.replace(`/orgs/${access.org.id}/overview`);
    }
  }, [access, orgId, router]);

  useEffect(() => {
    if (access?.kind === "portal" && orgId && detail.error) {
      setOpenErrorName(access.org.name);
      setOpeningOrgId(null);
    }
  }, [access, orgId, detail.error]);

  useEffect(() => {
    if (!accountPage && tab && !isPortalTab(tab) && allowedOrgId) {
      router.replace(`/orgs/${allowedOrgId}/overview`);
    }
  }, [tab, allowedOrgId, router, accountPage]);

  const seasons = detail.data?.seasons.items ?? [];
  useEffect(() => {
    if (seasons.length === 0) {
      setSeasonId(null);
      return;
    }
    setSeasonId((current) => {
      if (current && seasons.some((season) => season.id === current)) return current;
      return seasons.find((season) => season.status === "current")?.id ?? seasons[0]?.id ?? null;
    });
  }, [seasons]);

  const noticeItems: PortalNotice[] = useMemo(() => {
    if (!notices.data) return [];
    const rows = [...(notices.data.pinned ?? []), ...notices.data.items];
    return rows.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: noticeSentence(item),
      when: noticeWhen(item.createdAt),
      unread: item.readAt === null,
    }));
  }, [notices.data]);

  if (!ready || me.isPending) {
    return (
      <AppFrame mode={mode} signedIn={ready} compact>
        <StateFrame>
          <PortalLoading label="Checking sign-in" />
        </StateFrame>
      </AppFrame>
    );
  }
  if (me.isSuccess && orgs.isPending) {
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={[]}
        email={me.data.email}
        status="loading"
        onOpen={() => undefined}
        onRetry={() => undefined}
      />
    );
  }
  if (isDevSessionActive() && !me.data) {
    return (
      <AppFrame mode={mode} signedIn compact>
        <StateFrame>
          <PortalError
            title="Could not load this page"
            detail="The local screenshot session cannot open club data."
          />
        </StateFrame>
      </AppFrame>
    );
  }
  if (
    mapped === "sign-in" ||
    access?.kind === "denied" ||
    (mapped === "denied" && access?.kind !== "portal")
  ) {
    return (
      <AppFrame mode={mode} signedIn compact>
        <StateFrame>
          <PortalLoading label="Checking access" />
        </StateFrame>
      </AppFrame>
    );
  }
  if (access?.kind === "portal" && detail.error && me.data) {
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={access.orgs}
        email={me.data.email}
        status="open-error"
        openErrorName={access.org.name}
        lastUsedOrgId={lastUsedOrgId}
        onOpen={(org) => {
          setOpenErrorName(null);
          setOpeningOrgId(org.id);
          rememberClubId(browserClubStore(), org.id);
          router.push(`/orgs/${org.id}/overview`);
        }}
        onRetry={() => {
          void detail.refetch();
        }}
      />
    );
  }
  if (mapped === "error" && !orgs.data) {
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={[]}
        email={me.data?.email ?? ""}
        status="error"
        onOpen={() => undefined}
        onRetry={() => {
          void me.refetch();
          void orgs.refetch();
        }}
      />
    );
  }
  if (mapped === "error") {
    return (
      <AppFrame mode={mode} signedIn compact>
        <StateFrame>
          <PortalError
            title="Could not load this page"
            detail="The request failed. Try again."
            onRetry={() => {
              void me.refetch();
              void orgs.refetch();
              void detail.refetch();
            }}
          />
        </StateFrame>
      </AppFrame>
    );
  }
  if (!me.data || !orgs.data || !access) {
    return (
      <AppFrame mode={mode} signedIn compact>
        <StateFrame>
          <PortalLoading label="Checking access" />
        </StateFrame>
      </AppFrame>
    );
  }

  const profileName = portalProfileName(me.data);

  if (access.kind === "chooser" || openErrorName) {
    const chooserOrgs = access.kind === "chooser" ? access.orgs : access.orgs;
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={chooserOrgs}
        email={me.data.email}
        status={openErrorName ? "open-error" : openingOrgId ? "opening" : "ready"}
        openingOrgId={openingOrgId}
        openErrorName={openErrorName}
        lastUsedOrgId={lastUsedOrgId}
        onOpen={(org) => {
          setOpenErrorName(null);
          setOpeningOrgId(org.id);
          rememberClubId(browserClubStore(), org.id);
          router.push(`/orgs/${org.id}/overview`);
        }}
        onRetry={() => {
          void orgs.refetch();
        }}
      />
    );
  }

  if (detail.isPending) {
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={access.orgs}
        email={me.data.email}
        status="opening"
        openingOrgId={access.org.id}
        lastUsedOrgId={lastUsedOrgId}
        onOpen={() => undefined}
        onRetry={() => undefined}
      />
    );
  }
  if (!detail.data) {
    return (
      <ClubChooser
        mode={mode}
        onMode={setMode}
        orgs={access.orgs}
        email={me.data.email}
        status="open-error"
        openErrorName={access.org.name}
        lastUsedOrgId={lastUsedOrgId}
        onOpen={(org) => {
          setOpenErrorName(null);
          setOpeningOrgId(org.id);
          rememberClubId(browserClubStore(), org.id);
          router.push(`/orgs/${org.id}/overview`);
        }}
        onRetry={() => {
          void detail.refetch();
        }}
      />
    );
  }

  if (!detail.data.permissions.includes("staff.manage")) {
    return <PermissionDenied mode={mode} />;
  }

  const noticesState: PortalChrome["noticesState"] = notices.isPending
    ? "loading"
    : notices.error
      ? "error"
      : noticeItems.length === 0
        ? "empty"
        : "ready";

  const seasonsState: PortalChrome["seasonsState"] = seasons.length === 0 ? "empty" : "ready";

  const resolvedTab = tab && isPortalTab(tab) ? tab : "overview";

  return (
    <PortalShell
      mode={mode}
      setupSeasonId={setupSeasonId}
      accountPage={accountPage}
      portalBase={{
        orgId: access.org.id,
        orgName: detail.data.name,
        leagueName: detail.data.league?.name ?? null,
        tab: resolvedTab,
        navActive: accountPage ? null : resolvedTab,
        seasons,
        seasonId,
        seasonName: seasons.find((season) => season.id === seasonId)?.name ?? null,
        onSeason: setSeasonId,
        seasonsState,
        onRetrySeasons: () => {
          void detail.refetch();
        },
        profileName,
        profileRole: portalProfileRole(detail.data.permissions),
        orgs: access.orgs.map((org) => ({
          id: org.id,
          name: org.name,
          leagueName: org.league?.name ?? null,
        })),
        notices: noticeItems,
        noticesState,
        onRetryNotices: () => {
          void notices.refetch();
        },
        onMarkAllRead: () => {
          void Promise.all(
            noticeItems.filter((item) => item.unread).map((item) => markNoticeRead(item.id)),
          ).then(() => {
            void notices.refetch();
          });
        },
        unreadCount: noticeItems.filter((item) => item.unread).length,
        serviceStatus: serviceStatusFromHealth({
          pending: health.isPending,
          fetching: health.isFetching,
          reachable: health.data,
        }),
        onRetryHealth: () => {
          void health.refetch();
        },
      }}
    />
  );
}

function PortalShell({
  mode,
  portalBase,
  setupSeasonId,
  accountPage,
}: {
  mode: "light" | "dark";
  portalBase: Omit<PortalChrome, "navCounts">;
  setupSeasonId?: string | undefined;
  accountPage?: AccountPage | undefined;
}) {
  const details = useQueries({
    queries: portalBase.seasons.map((season) => ({
      queryKey: ["season", portalBase.orgId, season.id],
      queryFn: () => fetchSeasonDetail(portalBase.orgId, season.id),
      retry: false,
    })),
  });

  const portal: PortalChrome = {
    ...portalBase,
    navCounts: portalNavCounts(
      registrationPageCount(
        portalBase.seasons,
        details.map((detail) => detail.data),
      ),
    ),
  };

  if (!accountPage) {
    return (
      <Shell
        mode={mode}
        portal={portal}
        tab={portal.tab}
        setupSeasonId={setupSeasonId}
        accountPage={accountPage}
      />
    );
  }

  return (
    <Shell
      mode={mode}
      portal={portal}
      tab={portal.tab}
      setupSeasonId={setupSeasonId}
      accountPage={accountPage}
    >
      {accountPage === "profile" ? (
        <ProfilePage orgName={portal.orgName} roleLabel="Org Admin" />
      ) : null}
      {accountPage === "notifications" ? (
        <NotificationsPage orgId={portal.orgId} orgName={portal.orgName} />
      ) : null}
      {accountPage === "help" ? (
        <HelpPage orgName={portal.orgName} profileName={portal.profileName} />
      ) : null}
    </Shell>
  );
}

function PortalLoading({ label }: { label: string }) {
  return (
    <div className="portalstate" role="status" aria-live="polite">
      <span className="portalstateicon" aria-hidden="true">
        <Icon name="clock" size={20} />
      </span>
      <h2>{label}</h2>
      <div className="portalskeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function PortalError({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail: string;
  onRetry?: () => void;
}) {
  return (
    <div className="portalstate" role="alert">
      <span className="portalstateicon" aria-hidden="true">
        <Icon name="info" size={20} />
      </span>
      <h2>{title}</h2>
      <p>{detail}</p>
      {onRetry ? (
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
}
