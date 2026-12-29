import type { Mode } from "@sm/theme";
import { ModeToggle } from "./ModeToggle";

export function PermissionDenied({ mode }: { mode: Mode }) {
  const logo =
    mode === "dark"
      ? "/logos/sideline360-lockup-on-dark.svg"
      : "/logos/sideline360-lockup-on-light.svg";
  return (
    <div className="shell">
      <header className="header">
        <img className="logo" src={logo} alt="Sideline360" />
        <div className="controls">
          <ModeToggle mode={mode} />
        </div>
      </header>
      <main className="denied">
        <h1>You don’t have permission to view this page</h1>
        <p>
          <a href="/">Back to Home</a>
        </p>
      </main>
    </div>
  );
}
