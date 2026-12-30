import { type Mode, resolvePreferredMode } from "@sm/theme";

export const MODE_COOKIE = "sm-web-mode";

export function parseMode(value: string | undefined): Mode | null {
  if (value === "light" || value === "dark") return value;
  return null;
}

/** The user's Light/Dark choice always wins over a workspace default. */
export function modeFromUserChoice(
  userMode: string | undefined,
  workspaceDefault?: Mode | null,
): Mode {
  return resolvePreferredMode(parseMode(userMode), workspaceDefault ?? null);
}
