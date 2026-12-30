// Tokens 1.5.0 live beside the current light theme so mobile's `light` export stays unchanged.
export type { Mode, OrgTheme, Theme as TokenTheme, ThemeName } from "../tokens-1.5/theme";
export {
  applyWebTheme,
  buildOrgTheme,
  clearWebOrgTheme,
  getTheme as getTokenTheme,
  resolvePreferredMode,
} from "../tokens-1.5/theme";
