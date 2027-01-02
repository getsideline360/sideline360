import type { Mode } from "@sm/theme";
import { portalTab } from "@/lib/portal-tabs";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import { AppFrame, type PortalChrome } from "./AppFrame";
import { TeamsPage } from "./teams/TeamsPage";

export function Shell({ mode, portal, tab }: { mode: Mode; portal: PortalChrome; tab: string }) {
  const current = portalTab(tab);
  return (
    <AppFrame mode={mode} signedIn portal={{ ...portal, tab: current.slug }}>
      {current.slug === "teams" ? (
        <TeamsPage
          orgId={portal.orgId}
          orgName={portal.orgName}
          seasonId={portal.seasonId}
          seasonName={portal.seasonName}
        />
      ) : (
        <>
          <AdminPageHead
            kicker={portal.seasonName ? `${portal.orgName} · ${portal.seasonName}` : portal.orgName}
            title={current.slug === "overview" ? "Admin Overview" : current.label}
          />
          <div className="card stubcard">
            <div className="portalstate">
              <span className="portalstateicon" aria-hidden="true">
                <Icon name="clock" size={20} />
              </span>
              <h2>Not available yet</h2>
              <p>This tab is part of the portal shell. Feature screens land in a later change.</p>
            </div>
          </div>
        </>
      )}
    </AppFrame>
  );
}
