import type { Mode } from "@sm/theme";

export function ModeToggle({ mode }: { mode: Mode }) {
  const next: Mode = mode === "dark" ? "light" : "dark";
  return (
    <form action="/auth/mode" method="post">
      <input type="hidden" name="mode" value={next} />
      <button className="secondary" type="submit">
        {mode === "dark" ? "Light" : "Dark"}
      </button>
    </form>
  );
}
