import type { Mode } from "@sm/theme";
import { AppFrame } from "./AppFrame";

export function PermissionDenied({ mode }: { mode: Mode }) {
  return (
    <AppFrame mode={mode} signedIn>
      <main className="denied">
        <h1>You don’t have permission to view this page</h1>
        <p>
          <a href="/">Back to Home</a>
        </p>
      </main>
    </AppFrame>
  );
}
