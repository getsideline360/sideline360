// Maps design-tokens 1.5.0 (`theme.ts` / `buildOrgTheme`) onto the Theme shape the mobile
// controls already read. The rest of the app keeps `light`. Sign-in and registration use this.

import type { Theme } from "./index";
import { light, onboardingTheme } from "./index";
import { onboarding } from "./onboarding";
import { buildOrgTheme, getTheme, type Mode, type OrgTheme, resolvePreferredMode } from "./theme";

export type { Mode };
export { resolvePreferredMode };

/** Sample club from example-workspace-branding.json. Accents only; surfaces stay the base theme. */
export const SAMPLE_CLUB = {
  primary: "#0F2A56",
  secondary: "#C0C0C0",
} as const;

export interface ClubBranding {
  primary: string;
  secondary: string;
}

const cache = new Map<string, Theme>();

function tokensFor(mode: Mode, branding: ClubBranding | null): OrgTheme {
  if (branding === null) {
    const base = getTheme(mode);
    return {
      ...base,
      requestedMode: mode,
      org: {
        primary: base.colors.primary,
        secondary: base.colors.accent,
        rule: "default",
        primaryFallback: false,
        accentFallback: false,
        warnings: [],
      },
    };
  }
  return buildOrgTheme(branding.primary, branding.secondary, mode);
}

function mapTheme(mode: Mode, tokens: OrgTheme): Theme {
  const c = tokens.colors;
  const base = mode === "dark" ? darkShell() : onboardingTheme;
  return {
    ...base,
    name: mode,
    look: "pilot",
    color: {
      ...base.color,
      background: c.bg,
      surface: c.surface,
      surfaceRaised: c["surface-raised"],
      text: c["text-primary"],
      textMuted: c["text-muted"],
      border: c["border-control"],
      accent: c.primary,
      onAccent: c["on-primary"],
      danger: c.danger,
      onDanger: mode === "dark" ? c.bg : "#FFFFFF",
      success: c.success,
      focusRing: c["focus-ring"],
      overlay: mode === "dark" ? "#08142680" : onboarding.color.dim,
      placeholder: c["text-muted"],
      emphasis: c["brand-surface"],
      onEmphasis: c["on-brand-surface"],
      onEmphasisMuted: c["text-secondary"],
      emphasisTime: c["on-brand-surface"],
    },
    press: {
      accent: c["button-primary-pressed"],
      onAccent: c["button-primary-pressed-text"],
      disabled: c["button-primary-disabled"],
      onDisabled: c["button-primary-disabled-text"],
      secondary: c["button-neutral-pressed"],
      secondaryBorder: c["button-neutral-pressed-border"],
    },
    brandSurface: c["brand-surface"],
    onBrandSurface: c["on-brand-surface"],
  };
}

function darkShell(): Theme {
  return {
    ...onboardingTheme,
    name: "dark",
    color: {
      ...onboardingTheme.color,
      background: "#081426",
      surface: "#0F1D33",
      surfaceRaised: "#162640",
      text: "#FFFFFF",
      textMuted: "#A9BBD6",
      border: "#5C759B",
      accent: "#0069FD",
      onAccent: "#FFFFFF",
    },
  };
}

/** Sign-in and registration theme. User Light/Dark wins; club colours are accents only. */
export function pilotTheme(mode: Mode, branding: ClubBranding | null = null): Theme {
  const key = `${mode}:${branding?.primary ?? ""}:${branding?.secondary ?? ""}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const next = mapTheme(mode, tokensFor(mode, branding));
  cache.set(key, next);
  return next;
}

/** The rest of the app stays on the current light look. */
export function appTheme(): Theme {
  return light;
}
