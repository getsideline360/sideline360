import type { OrgSummary } from "@sm/contracts";
import type { Mode } from "@sm/theme";
import Link from "next/link";
import { orgInitials } from "@/lib/portal-tabs";
import { AdminPageHead } from "@/ui/PageHead";
import { AppFrame } from "./AppFrame";
import { SignOutButton } from "./SignOutButton";

export function ClubChooser({
  mode,
  orgs,
  profileName,
}: {
  mode: Mode;
  orgs: OrgSummary[];
  profileName: string;
}) {
  return (
    <AppFrame mode={mode} signedIn compact>
      <AdminPageHead kicker={profileName} title="Choose a club" sub="Open a club you administer." />
      <ul className="chooser card">
        {orgs.map((org) => (
          <li key={org.id}>
            <Link className="chooserrow" href={`/orgs/${org.id}/overview`}>
              <span className="crest sm" aria-hidden="true">
                {orgInitials(org.name)}
              </span>
              <span>
                <span className="droptitle">{org.name}</span>
                <span className="dropsub">{org.league ? org.league.name : "Org Admin"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="choosersign">
        <SignOutButton />
      </p>
    </AppFrame>
  );
}
