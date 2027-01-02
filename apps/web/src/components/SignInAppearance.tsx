"use client";

import type { Mode } from "@sm/theme";
import { MODE_COOKIE } from "@/lib/mode";
import { Icon } from "@/ui/icons";

export function SignInAppearance({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  function choose(next: Mode) {
    void cookieStore.set({ name: MODE_COOKIE, value: next, path: "/", sameSite: "lax" });
    document.documentElement.setAttribute("data-theme", next);
    onMode(next);
  }

  return (
    <div className="signinappear">
      <span className="signinappearl" id="appearance-label">
        Appearance
      </span>
      <fieldset className="signinmodes" aria-labelledby="appearance-label">
        <legend className="sr-only">Appearance</legend>
        <button
          type="button"
          aria-pressed={mode === "light"}
          className={mode === "light" ? "signinmode on" : "signinmode"}
          onClick={() => choose("light")}
        >
          {mode === "light" ? <Icon name="check" size={14} /> : <Icon name="sun" size={14} />}
          Light
        </button>
        <button
          type="button"
          aria-pressed={mode === "dark"}
          className={mode === "dark" ? "signinmode on" : "signinmode"}
          onClick={() => choose("dark")}
        >
          {mode === "dark" ? <Icon name="check" size={14} /> : <Icon name="moon" size={14} />}
          Dark
        </button>
      </fieldset>
    </div>
  );
}
