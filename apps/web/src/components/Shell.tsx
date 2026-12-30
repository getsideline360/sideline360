import type { Mode } from "@sm/theme";
import { AdminPageHead } from "@/ui/PageHead";
import { EmptyState } from "@/ui/States";
import { AppFrame } from "./AppFrame";

export function Shell({ mode, devSession }: { mode: Mode; devSession: boolean }) {
  return (
    <AppFrame mode={mode} signedIn>
      {devSession ? (
        <p className="banner" role="status">
          Local dev-only session. This is not a real sign-in and is never included in production
          builds.
        </p>
      ) : null}
      <AdminPageHead
        kicker="Sideline360"
        title="Home"
        sub="This area is empty until feature screens land."
      />
      <div className="card" style={{ marginTop: 24, padding: 24 }}>
        <EmptyState title="Nothing here yet" detail="Feature screens will use this frame." />
      </div>
    </AppFrame>
  );
}
