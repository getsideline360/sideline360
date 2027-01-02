import type { Mode } from "@sm/theme";
import { Icon } from "@/ui/icons";
import { AppFrame } from "./AppFrame";

export function PermissionDenied({ mode }: { mode: Mode }) {
  return (
    <AppFrame mode={mode} signedIn compact>
      <main className="denied card">
        <span className="deniedicon" aria-hidden="true">
          <Icon name="lock" size={20} />
        </span>
        <h1>You don’t have access to this portal</h1>
        <p>This portal is only for club administrators. Ask an Org Admin if you need access.</p>
        <p>
          <a href="/">Back to Home</a>
        </p>
      </main>
    </AppFrame>
  );
}
