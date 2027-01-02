import type { Mode } from "@sm/theme";
import { portalTab } from "@/lib/portal-tabs";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import { AppFrame, type PortalChrome } from "./AppFrame";
import { RegistrationHub } from "./registration/RegistrationHub";
import { RegistrationSetup } from "./registration/RegistrationSetup";
import { SignupsList } from "./registration/SignupsList";

export function Shell({
  mode,
  portal,
  tab,
  setupSeasonId,
  signupsSeasonId,
}: {
  mode: Mode;
  portal: PortalChrome;
  tab: string;
  setupSeasonId?: string;
  signupsSeasonId?: string;
}) {
  const current = portalTab(tab);
  const setup = current.slug === "registrations";
  return (
    <AppFrame mode={mode} signedIn portal={{ ...portal, tab: current.slug }}>
      {signupsSeasonId && current.slug === "registrations" ? (
        <SignupsList orgId={portal.orgId} seasonId={signupsSeasonId} />
      ) : setupSeasonId && current.slug === "registrations" ? (
        <RegistrationSetup orgId={portal.orgId} seasonId={setupSeasonId} />
      ) : setup ? (
        <RegistrationHub
          orgId={portal.orgId}
          orgName={portal.orgName}
          seasons={portal.seasons}
          canManage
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
