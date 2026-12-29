import type { Mode } from "@sm/theme";
import { ModeToggle } from "./ModeToggle";

export function Shell({ mode, devSession }: { mode: Mode; devSession: boolean }) {
  const logo =
    mode === "dark"
      ? "/logos/sideline360-lockup-on-dark.svg"
      : "/logos/sideline360-lockup-on-light.svg";
  return (
    <div className="shell">
      <header className="header">
        <img className="logo" src={logo} alt="Sideline360" />
        <nav className="nav" aria-label="Main">
          <span>Home</span>
        </nav>
        <div className="controls">
          <ModeToggle mode={mode} />
          <form action="/auth/sign-out" method="post">
            <button className="secondary" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main>
        {devSession ? (
          <p className="banner" role="status">
            Local dev-only session. This is not a real sign-in and is never included in production
            builds.
          </p>
        ) : null}
      </main>
    </div>
  );
}
