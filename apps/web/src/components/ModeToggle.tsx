import type { Mode } from "@sm/theme";
import { Icon } from "@/ui/icons";

export function ModeToggle({ mode }: { mode: Mode }) {
  return (
    <fieldset className="mode">
      <legend className="sr-only">Appearance</legend>
      <form action="/auth/mode" method="post">
        <input type="hidden" name="mode" value="light" />
        <button type="submit" className={mode === "light" ? "on" : ""}>
          <Icon name="sun" size={14} /> Light
        </button>
      </form>
      <form action="/auth/mode" method="post">
        <input type="hidden" name="mode" value="dark" />
        <button type="submit" className={mode === "dark" ? "on" : ""}>
          <Icon name="moon" size={14} /> Dark
        </button>
      </form>
    </fieldset>
  );
}
