import {
  type ClubBranding,
  light,
  type Mode,
  pilotTheme,
  resolvePreferredMode,
  SAMPLE_CLUB,
  type Theme,
  withSystemFont,
} from "@sm/theme";
import { createContext, type ReactNode, useContext, useMemo, useState } from "react";
import { useWindowDimensions } from "react-native";

const ThemeContext = createContext<Theme | null>(null);

interface Appearance {
  mode: Mode;
  branding: ClubBranding | null;
}

const AppearanceContext = createContext<Appearance | null>(null);

function previewFromUrl(): { mode: Mode | null; club: boolean } {
  if (typeof window === "undefined" || window.location === undefined) {
    return { mode: null, club: false };
  }
  const q = new URLSearchParams(window.location.search);
  const theme = q.get("theme");
  return {
    mode: theme === "dark" || theme === "light" ? theme : null,
    club: q.get("club") === "sample",
  };
}

/** Holds the user's Light/Dark choice and optional club accents. The rest of the app stays on `light`. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const preview = previewFromUrl();
  const [mode] = useState<Mode>(resolvePreferredMode(preview.mode, "light"));
  const [branding] = useState<ClubBranding | null>(preview.club ? SAMPLE_CLUB : null);
  const appearance = useMemo(() => ({ mode, branding }), [mode, branding]);
  return (
    <AppearanceContext.Provider value={appearance}>
      <ThemeContext.Provider value={light}>{children}</ThemeContext.Provider>
    </AppearanceContext.Provider>
  );
}

function useAppearance(): Appearance {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error("useAppearance must be used inside ThemeProvider");
  return value;
}

/** Sign-in, create account and verify: shared controls read the 1.5.0 tokens for the chosen mode. */
export function OnboardingThemeProvider({ children }: { children: ReactNode }) {
  const { mode, branding } = useAppearance();
  return (
    <ThemeContext.Provider value={pilotTheme(mode, branding)}>{children}</ThemeContext.Provider>
  );
}

/** Registration screens only: same tokens and club accents, without restyling the rest of the app. */
export function RegistrationThemeProvider({ children }: { children: ReactNode }) {
  const { mode, branding } = useAppearance();
  return (
    <ThemeContext.Provider value={pilotTheme(mode, branding)}>{children}</ThemeContext.Provider>
  );
}

/**
 * Above `scale` (the user's text size), the subtree draws in the platform font instead of the named faces.
 * The chat room uses it: at the largest sizes Manrope sets about 12% wider than the iPhone's font and a post no longer
 * fits on an iPhone SE, and the text cap can't go below 2x (WCAG 1.4.4). 023, user 2026-12-12.
 */
export function SystemFontAbove({ scale, children }: { scale: number; children: ReactNode }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const value = fontScale > scale ? withSystemFont(theme) : theme;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside ThemeProvider");
  return theme;
}

/**
 * `const useStyles = makeStyles((t) => StyleSheet.create({...}))`; `const styles = useStyles()`.
 * The factory runs once per theme  and the result is cached.
 */
export function makeStyles<T>(factory: (theme: Theme) => T): () => T {
  const cache = new WeakMap<Theme, T>();
  // biome-ignore lint/correctness/noComponentHookFactories: makeStyles is the documented per-theme style hook factory (theme-tokens.md)
  return function useStyles(): T {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (styles === undefined) {
      styles = factory(theme);
      cache.set(theme, styles);
    }
    return styles;
  };
}
