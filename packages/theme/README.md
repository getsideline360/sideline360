**[BRAND & LAYOUT] -> [TECH LEAD / ARCHITECT]**

# Sideline360 design tokens

Shared visual system for the Web Portal and Expo mobile app. Light is the default. The Owner Portal uses a separate, fixed theme.

- `tokens.json`: single source of truth, using W3C-style `$type` and `$value` tokens. Colors use hex strings; dimensions are numbers in px (equivalent to React Native dp/pt). Composite font and grid tokens use custom structures.
- `tokens.css`: generated CSS variables for `:root` / `[data-theme="light"]`, `[data-theme="dark"]`, and `[data-theme="owner"]`.
- `theme.ts`: standalone typed React Native/web theme and `buildOrgTheme()`, generated from `theme.template.ts`.
- `logos/`: approved Sideline360 logo assets; see [Logo usage](#logo-usage).
- `example-workspace-branding.json`: example API response.
- Regenerate CSS and TS after editing tokens or the template: `python3 generate.py`.
- Test: `node test-theme.cjs`. Set `TSC` to the TypeScript compiler executable if needed.

```ts
import { buildOrgTheme, getTheme, nativeTextStyle, applyWebTheme } from "./theme";

const org = buildOrgTheme("#0F2A56", "#C0C0C0", "light");
const label = nativeTextStyle("h1", org); // React Native Text style
applyWebTheme(document.documentElement, org); // Web: sets data-theme and --org-* values
const owner = getTheme("owner");
```

On web, semantic colors are `--color-*`. Set `--org-*` overrides on the element carrying `data-theme`, or on a `data-org-theme` element, so inherited values are recalculated. Apply the complete set with `applyWebTheme()` when switching workspaces or modes; use `clearWebOrgTheme()` to restore defaults. Owner Portal ignores organization overrides.

Use the original two-ribbon circular S and `SIDELINE — 360 —` artwork without recoloring or retypesetting it. Club branding does not recolor the Sideline360 logo. For add-on marks, `logo-contrast` is black on light backgrounds and white on dark backgrounds.

## Colors

| Role               | Light                 | Dark                  | Owner Portal          |
| ------------------ | --------------------- | --------------------- | --------------------- |
| `bg`               | `#F4F6F9`             | `#081426`             | `#0B0D10`             |
| `surface`          | `#FFFFFF`             | `#0F1D33`             | `#12151A`             |
| `surface-raised`   | `#FFFFFF`             | `#162640`             | `#181C22`             |
| `text-primary`     | `#081426`             | `#FFFFFF`             | `#F3F4F6`             |
| `text-secondary`   | `#334155`             | `#DCEAFF`             | `#C3CAD3`             |
| `text-muted`       | `#526075`             | `#A9BBD6`             | `#A3ACB8`             |
| `border`           | `#E2E8F0`             | `#29405F`             | `#262B33`             |
| `border-subtle`    | `#E2E8F0`             | `#29405F`             | `#262B33`             |
| `border-control`   | `#838FA1`             | `#5C759B`             | `#7C8796`             |
| `border-strong`    | `#6D7B8F`             | `#7189AA`             | `#7C8796`             |
| `primary`          | `#0069FD`             | `#0069FD`             | `#84CC16`             |
| `primary-hover`    | `#005CDF`             | `#005CDF`             | `#93D232`             |
| `primary-pressed`  | `#0054CA`             | `#0054CA`             | `#9DD645`             |
| `primary-border`   | `#0069FD`             | `#0069FD`             | `#84CC16`             |
| `primary-subtle`   | `#EAF2FF`             | `#16345F`             | `#16200C`             |
| `on-primary`       | `#FFFFFF`             | `#FFFFFF`             | `#0B0D10`             |
| `accent`           | `#0084FF`             | `#0084FF`             | `#A3E635`             |
| `link`             | `#0052CC`             | `#9CCBFF`             | `#A3E635`             |
| `focus-ring`       | `#0084FF`             | `#0084FF`             | `#A3E635`             |
| `brand-surface`    | `#081426`             | `#081426`             | `#12151A`             |
| `on-brand-surface` | `#FFFFFF`             | `#FFFFFF`             | `#FFFFFF`             |
| `logo-contrast`    | `#000000`             | `#FFFFFF`             | `#FFFFFF`             |
| `success` / subtle | `#146C3B` / `#E6F6EC` | `#A7F3C4` / `#123524` | `#A7F3C4` / `#123524` |
| `warning` / subtle | `#8F5700` / `#FDF1DC` | `#FCD38D` / `#3A2A12` | `#FCD38D` / `#3A2A12` |
| `danger` / subtle  | `#B83219` / `#FDECE8` | `#FFB4A3` / `#451A14` | `#FFB4A3` / `#451A14` |
| `info` / subtle    | `#0052CC` / `#EAF2FF` | `#BFDBFE` / `#16345F` | `#BFDBFE` / `#16345F` |

- Light uses canvas `#F4F6F9`, white cards, and Sideline Blue `#0069FD` primary buttons. Dark product UI uses Deep Navy `#081426`, matching the app mockup; pure black remains an approved brand background.
- Use `link` for colored text. `accent` is for non-text indicators, icons, and decoration; `secondary` is decorative only. Use `primary`, `primary-border`, and `on-primary` together for filled buttons.
- Blue or dark buttons always use white text. See [Blue button and Electric Blue rule](#blue-button-and-electric-blue-rule).
- The primitive palette preserves SidelineTrack status colors: amber `#B8740A` / `#FDF1DC`, green `#146C3B` / `#E6F6EC`, and red `#D9482B`. Amber on its subtle background is 3.39:1, and white on red is 4.28:1. Light semantic warning and danger text therefore use darker shades, `#8F5700` and `#B83219`. Club branding never changes status semantics; pair every status color with a label or icon.
- `border.subtle` is decorative. Use `border.control` for controls that need a 3:1 boundary. Focus indicator: 3px ring with a 2px offset; see [Focus ring](#focus-ring).

### Control boundaries

- **Decorative:** Use `border.subtle` only for dividers and card outlines. It remains `#E2E8F0` in Light and `#29405F` in Dark. The legacy `border` color is retained as an alias.
- **Interactive:** Use `border.control` for inputs, textareas, dropdowns, checkboxes, radios, toggles, outline buttons, and selectable pills, including the registration athlete pills.
- **Naming:** JSON defines these under `theme.<mode>.border.subtle` and `theme.<mode>.border.control`. CSS provides `--border-subtle` and `--border-control`, aliases of `--color-border-subtle` and `--color-border-control`. React Native uses `getTheme(mode).border.subtle` and `getTheme(mode).border.control`, or the corresponding flat color names below. Existing border-width tokens remain unchanged; the top-level JSON `border` group still contains only those shared widths.

The suggested Light color `#8A96A8` is about 3.00:1 on white but only 2.77:1 on `#F4F6F9`. `#838FA1` is a slightly darker slate that clears 3:1 on both. Ratios below are truncated to two decimals.

| Token                                             | Light     | White `#FFFFFF` | Canvas `#F4F6F9` | Dark      | Background `#081426` | Surface `#0F1D33` |
| ------------------------------------------------- | --------- | --------------- | ---------------- | --------- | -------------------- | ----------------- |
| `border-control`                                  | `#838FA1` | 3.27:1          | 3.02:1           | `#5C759B` | 3.92:1               | 3.59:1            |
| `input-border`, `checkbox-border`, `radio-border` | `#838FA1` | 3.27:1          | 3.02:1           | `#5C759B` | 3.92:1               | 3.59:1            |
| `toggle-off`, `toggle-off-border`                 | `#838FA1` | 3.27:1          | 3.02:1           | `#5C759B` | 3.92:1               | 3.59:1            |
| `border-control-hover`, `toggle-off-hover`        | `#6D7B8F` | 4.30:1          | 3.97:1           | `#7189AA` | 5.14:1               | 4.71:1            |
| `focus-ring`, `border-control-focus`              | `#0084FF` | 3.65:1          | 3.37:1           | `#0084FF` | 5.04:1               | 4.61:1            |
| `border-control-error`                            | `#B83219` | 5.98:1          | 5.52:1           | `#FFB4A3` | 10.81:1              | 9.89:1            |
| `toggle-on`, `toggle-on-border`, `choice-checked` | `#0069FD` | 4.73:1          | 4.36:1           | `#0069FD` | 3.89:1               | 3.56:1            |
| `border-subtle`                                   | `#E2E8F0` | 1.23:1          | 1.13:1           | `#29405F` | 1.75:1               | 1.60:1            |
| `border-control-disabled`                         | `#E2E8F0` | 1.23:1          | 1.13:1           | `#29405F` | 1.75:1               | 1.60:1            |

| Foreground / adjacent fill                    | Light                           | Dark                            |
| --------------------------------------------- | ------------------------------- | ------------------------------- |
| `toggle-off-thumb` / `toggle-off`             | `#FFFFFF` on `#838FA1` — 3.27:1 | `#FFFFFF` on `#5C759B` — 4.69:1 |
| `toggle-off-thumb` / `toggle-off-hover`       | `#FFFFFF` on `#6D7B8F` — 4.30:1 | `#FFFFFF` on `#7189AA` — 3.58:1 |
| `toggle-on-thumb` / `toggle-on`               | `#FFFFFF` on `#0069FD` — 4.73:1 | `#FFFFFF` on `#0069FD` — 4.73:1 |
| `choice-checked-indicator` / `choice-checked` | `#FFFFFF` on `#0069FD` — 4.73:1 | `#FFFFFF` on `#0069FD` — 4.73:1 |
| `border-control-error` / `danger-subtle`      | `#B83219` on `#FDECE8` — 5.22:1 | `#FFB4A3` on `#451A14` — 8.72:1 |
| `disabled-text` / `disabled-bg`               | `#526075` on `#E2E8F0` — 5.17:1 | `#A9BBD6` on `#162640` — 7.77:1 |
| `toggle-disabled-thumb` / `toggle-disabled`   | `#526075` on `#E2E8F0` — 5.17:1 | `#A9BBD6` on `#162640` — 7.77:1 |

- **Hover and additional surfaces:** Use `border-control-hover` on hover or press. The default control border is intended for `bg`, `surface`, and `surface-raised`. For a control placed on a hover, pressed, or tinted surface, use `border-control-hover` even in its default state.
- **Focus:** Use a 3px `focus-ring` with a 2px offset, and `border-control-focus` for the control itself. Light, Dark, and organization themes use `#0084FF`. The separate Owner Portal keeps its lime focus ring.
- **Error:** Use `border-control-error` with an error icon and message. If an invalid control is focused, keep its error border and add the offset focus ring.
- **Disabled:** Use `disabled-bg`, `disabled-text`, and `border-control-disabled`. Disabled toggles use `toggle-disabled` and `toggle-disabled-thumb`. Disabled controls do not respond to hover. Inactive components and decorative borders are exempt from WCAG 1.4.11; do not reduce the whole control's opacity.
- **Selected:** On-state toggles and checked checkboxes/radios follow the resolved primary color, including accessible club colors. Owner Portal has corresponding boundary tokens. In Owner Portal, a hovered off-state toggle keeps `toggle-off-hover` as its fill and uses `border-control-hover` for its outline.
- **Other existing boundaries:** `border-strong`, `primary-border`, and `chip-not-going-border` already meet 3:1 on the main surfaces and are unchanged.

**Owner Portal palette:** Approved by Jason Anderson on December 28, 2026.

### Opaque pressed states

Pressed feedback changes to an opaque color token and applies scale. Never apply opacity to a pressed control. Each component has a matching `-text` and `-icon` token; outlined and tinted controls also have a `-border` token where listed below. Filled buttons continue to use `button-primary-pressed` / `button-primary-pressed-text` (#0054CA with white text by default). Existing `chip-not-going-pressed` and `snackbar-action-pressed` remain available.

`primary` (#0069FD) on `primary-subtle` (#EAF2FF) is only 4.20:1. Use the paired text tokens below instead. To keep a label unchanged between default and pressed states, use the same pressed-text token for the default subtle control as well.

| Foreground / pressed fill                                   | Light                                | Dark                                 |
| ----------------------------------------------------------- | ------------------------------------ | ------------------------------------ |
| `primary-subtle-pressed-text` / `primary-subtle-pressed`    | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `primary-subtle-pressed-icon` / `primary-subtle-pressed`    | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `primary-subtle-pressed-border` / `primary-subtle-pressed`  | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `accent-subtle-pressed-text` / `accent-subtle-pressed`      | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `accent-subtle-pressed-icon` / `accent-subtle-pressed`      | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `accent-subtle-pressed-border` / `accent-subtle-pressed`    | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `button-neutral-pressed-text` / `button-neutral-pressed`    | `#081426` on `#E6EBF2` — **15.39:1** | `#FFFFFF` on `#223553` — **12.33:1** |
| `button-neutral-pressed-icon` / `button-neutral-pressed`    | `#081426` on `#E6EBF2` — **15.39:1** | `#FFFFFF` on `#223553` — **12.33:1** |
| `button-neutral-pressed-border` / `button-neutral-pressed`  | `#6D7B8F` on `#E6EBF2` — **3.59:1**  | `#7189AA` on `#223553` — **3.44:1**  |
| `link-pressed-text` / `link-pressed`                        | `#0052CC` on `#DEEBFF` — **5.66:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `link-pressed-icon` / `link-pressed`                        | `#0052CC` on `#DEEBFF` — **5.66:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `chip-going-pressed-text` / `chip-going-pressed`            | `#146C3B` on `#D8F0E2` — **5.39:1**  | `#A7F3C4` on `#193F2D` — **9.08:1**  |
| `chip-going-pressed-icon` / `chip-going-pressed`            | `#146C3B` on `#D8F0E2` — **5.39:1**  | `#A7F3C4` on `#193F2D` — **9.08:1**  |
| `chip-going-pressed-border` / `chip-going-pressed`          | `#146C3B` on `#D8F0E2` — **5.39:1**  | `#A7F3C4` on `#193F2D` — **9.08:1**  |
| `chip-primary-pressed-text` / `chip-primary-pressed`        | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `chip-primary-pressed-icon` / `chip-primary-pressed`        | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `chip-primary-pressed-border` / `chip-primary-pressed`      | `#0054CA` on `#DEEBFF` — **5.58:1**  | `#9CCBFF` on `#193A62` — **6.80:1**  |
| `chip-warning-pressed-text` / `chip-warning-pressed`        | `#8F5700` on `#FCE9CC` — **5.00:1**  | `#FCD38D` on `#44321A` — **8.64:1**  |
| `chip-warning-pressed-icon` / `chip-warning-pressed`        | `#8F5700` on `#FCE9CC` — **5.00:1**  | `#FCD38D` on `#44321A` — **8.64:1**  |
| `chip-warning-pressed-border` / `chip-warning-pressed`      | `#8F5700` on `#FCE9CC` — **5.00:1**  | `#FCD38D` on `#44321A` — **8.64:1**  |
| `chip-danger-pressed-text` / `chip-danger-pressed`          | `#B83219` on `#FCE5E0` — **4.96:1**  | `#FFB4A3` on `#52231B` — **7.62:1**  |
| `chip-danger-pressed-icon` / `chip-danger-pressed`          | `#B83219` on `#FCE5E0` — **4.96:1**  | `#FFB4A3` on `#52231B` — **7.62:1**  |
| `chip-danger-pressed-border` / `chip-danger-pressed`        | `#B83219` on `#FCE5E0` — **4.96:1**  | `#FFB4A3` on `#52231B` — **7.62:1**  |
| `chip-info-pressed-text` / `chip-info-pressed`              | `#0052CC` on `#DEEBFF` — **5.66:1**  | `#BFDBFE` on `#193A62` — **8.10:1**  |
| `chip-info-pressed-icon` / `chip-info-pressed`              | `#0052CC` on `#DEEBFF` — **5.66:1**  | `#BFDBFE` on `#193A62` — **8.10:1**  |
| `chip-info-pressed-border` / `chip-info-pressed`            | `#0052CC` on `#DEEBFF` — **5.66:1**  | `#BFDBFE` on `#193A62` — **8.10:1**  |
| `segment-pressed-text` / `segment-pressed`                  | `#334155` on `#CBD5E1` — **6.97:1**  | `#DCEAFF` on `#263A58` — **9.43:1**  |
| `segment-pressed-icon` / `segment-pressed`                  | `#334155` on `#CBD5E1` — **6.97:1**  | `#DCEAFF` on `#263A58` — **9.43:1**  |
| `tab-pressed-text` / `tab-pressed`                          | `#526075` on `#E6EBF2` — **5.33:1**  | `#A9BBD6` on `#223553` — **6.32:1**  |
| `tab-pressed-icon` / `tab-pressed`                          | `#526075` on `#E6EBF2` — **5.33:1**  | `#A9BBD6` on `#223553` — **6.32:1**  |
| `list-row-pressed-text` / `list-row-pressed`                | `#081426` on `#E8EDF3` — **15.67:1** | `#FFFFFF` on `#223553` — **12.33:1** |
| `list-row-pressed-icon` / `list-row-pressed`                | `#081426` on `#E8EDF3` — **15.67:1** | `#FFFFFF` on `#223553` — **12.33:1** |
| `brand-surface-pressed-text` / `brand-surface-pressed`      | `#FFFFFF` on `#212C3C` — **14.09:1** | `#FFFFFF` on `#212C3C` — **14.09:1** |
| `brand-surface-pressed-icon` / `brand-surface-pressed`      | `#FFFFFF` on `#212C3C` — **14.09:1** | `#FFFFFF` on `#212C3C` — **14.09:1** |
| `brand-control-pressed-text` / `brand-control-pressed`      | `#FFFFFF` on `#303A49` — **11.49:1** | `#FFFFFF` on `#303A49` — **11.49:1** |
| `brand-control-pressed-icon` / `brand-control-pressed`      | `#FFFFFF` on `#303A49` — **11.49:1** | `#FFFFFF` on `#303A49` — **11.49:1** |
| `brand-control-pressed-border` / `brand-control-pressed`    | `#FFFFFF` on `#303A49` — **11.49:1** | `#FFFFFF` on `#303A49` — **11.49:1** |
| `list-row-pressed-secondary` / `list-row-pressed`           | `#334155` on `#E8EDF3` — **8.79:1**  | `#DCEAFF` on `#223553` — **10.13:1** |
| `list-row-pressed-muted` / `list-row-pressed`               | `#526075` on `#E8EDF3` — **5.42:1**  | `#A9BBD6` on `#223553` — **6.32:1**  |
| `brand-surface-pressed-secondary` / `brand-surface-pressed` | `#DCEAFF` on `#212C3C` — **11.57:1** | `#DCEAFF` on `#212C3C` — **11.57:1** |
| `brand-control-text` / `brand-control`                      | `#FFFFFF` on `#172233` — **15.99:1** | `#FFFFFF` on `#172233` — **15.99:1** |

- **Default dark control:** `brand-control` is the opaque resting fill for Directions on a dark hero or header, with `brand-control-text`. It is `#172233` in Light and `#172233` in Dark, replacing the translucent fills in the UX boards.
- **Use:** `primary-subtle-pressed` covers Going, Still going, RSVP, and See all. `brand-surface-pressed` covers dark hero cards and headers in both Light and Dark, including the bell, avatar, and role subtitle.

**Organization themes:** `buildOrgTheme()` derives `primary-subtle-pressed` from the resolved club primary and `accent-subtle-pressed` from the resolved accent. It reduces the tint and darkens Light text or lightens Dark text until text reaches 4.5:1 and icons and borders reach 3:1; if no tint passes, it uses the base theme's pair. Dark brand-surface pressed fills are derived from the resolved `brand-surface`. All of these values are in `derived.<mode>.component_colors`.

### Focus ring

- `focus.ring.width` = **3**, `focus.ring.offset` = **2**, and `focus.ring.color` = **#0084FF** in Light, Dark, and organization themes. The separate Owner Portal retains its lime focus ring. CSS uses `--focus-ring-width`, `--focus-ring-offset`, and `--focus-ring-color`; React Native uses `getTheme(mode).focus.ring`. The older `border.focus` and `border["focus-offset"]` values match these dimensions.
- **Always use the 2 offset (gap).** The focus ring must sit on the surrounding parent surface: white `#FFFFFF` or canvas `#F4F6F9` in Light; background `#081426`, surface `#0F1D33`, or a dark header/hero in Dark. Never draw the ring directly on or inside a tinted track or fill.
- For the **List / Calendar segmented control**, the segments sit inside a tinted track. Draw the offset ring around the **entire segmented control**, on the parent surface, rather than around an inner segment within that track.
- On the parent surfaces, `#0084FF` is **3.65:1** on white, **3.37:1** on canvas, **5.04:1** on Dark background, **4.61:1** on Dark surface, and **5.04:1** on the default dark hero/header. No `focus-ring-on-tint` fallback is needed.

## Logo usage

Use the existing two-ribbon circular S and the `SIDELINE — 360 —` wordmark from `logos/`. The six SVG files are the canonical logo source. All PNG logo files are exports generated directly from those SVGs by uniform scaling, with the same built-in clear-space padding.

**Approval:** Jason approved the SVG logo set as the official Sideline360 logo on Dec 28, 2026 at 9:27 PM CT. The comparison sheets from that approval are kept in `logos/approval-record-2026-12-28/`. The previous raster logos are archived in `logos/_archive-pre-svg-2026-12-28/`.

| Asset              | Use on                                          | Canonical SVG                                                           | PNG exports                                                                                            |
| ------------------ | ----------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Lockup, black text | White `#FFFFFF`, canvas `#F4F6F9`               | `sideline360-lockup-on-light.svg`                                       | `sideline360-lockup-on-light.png`, `@1x`, `@2x`, `@3x`                                                 |
| Lockup, white text | Deep Navy `#081426`, black `#000000`            | `sideline360-lockup-on-dark.svg`                                        | `sideline360-lockup-on-dark.png`, `@1x`, `@2x`, `@3x`                                                  |
| Lockup on navy     | Fixed Deep Navy `#081426` background            | `sideline360-lockup-on-dark.svg`                                        | `sideline360-lockup-navy.png`, `@1x`, `@2x`, `@3x`                                                     |
| Lockup on black    | Fixed black `#000000` background                | `sideline360-lockup-on-dark.svg`                                        | `sideline360-lockup-black.png`, `@1x`, `@2x`, `@3x`                                                    |
| S mark             | Black-and-blue on light; white-and-blue on dark | `sideline360-mark-on-light.svg`, `sideline360-mark-on-dark.svg`         | `sideline360-mark-on-light*.png`, `sideline360-mark-on-dark*.png`: 24, 48, 96, 192, 512, 1024, 2048 px |
| Wordmark           | Black-and-blue on light; white-and-blue on dark | `sideline360-wordmark-on-light.svg`, `sideline360-wordmark-on-dark.svg` | `sideline360-wordmark-on-light.png`, `sideline360-wordmark-on-dark.png`, with `@1x`, `@2x`, `@3x`      |

Density files use the suffix before the extension, for example `sideline360-lockup-on-light@2x.png`. The unsuffixed file is the largest version (2048 px for the S mark). The light-background lockup and wordmark PNG exports keep their previous canvas dimensions; the small difference from the SVG canvas is only padding. The `logos` section of `tokens.json` and the exported `logos` object in `theme.ts` record the canonical SVG in `source`/`svg`, and every PNG export, dimension, and aspect ratio in `pngExports` (also retained as `files` for compatibility). Aspect ratios are calculated from the SVG viewBox. Paths are relative to the package root; bundle the images with your application. CSS provides `--logo-<asset>-svg` for the canonical SVG and `--logo-<asset>` for the PNG export, with URLs relative to `tokens.css`. `logos/logo-check.png` is a verification sheet, not a production asset.

### Minimum sizes

Measure the visible artwork, excluding the padding built into each file.

| Logo              | Minimum artwork width      | Minimum width of the complete image |
| ----------------- | -------------------------- | ----------------------------------- |
| Horizontal lockup | 120 px/pt (32 mm in print) | 151 px/pt                           |
| S mark            | 24 px/pt                   | 32 px/pt                            |
| Wordmark          | 100 px/pt                  | 121 px/pt on light and dark         |

The 24 px mark exports are available for compact uses, but the visible mark inside that file is smaller than 24 px because of the built-in padding.

### Clear space

Keep clear space on all four sides equal to the height of **360**, measured from the edges of the visible artwork. The brand guide describes this as about **1/4 of the lockup's height**. Measured in the current artwork, 360 is **0.288 × the visible lockup height** in Light and **0.286 ×** in Dark (**0.1565 ×** and **0.155 ×** the full padded image height). Use **0.29 × the visible lockup height** as a single safe value. For example, a visible lockup 100 pt tall needs 29 pt of clear space on every side. The supplied files already include at least this padding for the lockups; do not trim it away. Apply the same clearance when using the mark or wordmark separately.

### Rules

- Do not redraw, re-typeset, recolor, stretch, rotate, crop, or rearrange the logo. Add no effects, outlines, or drop shadows.
- Scale uniformly only. Set either width or height and preserve the original aspect ratio, for example with CSS `height: auto` or React Native `resizeMode: "contain"`.
- Use only white `#FFFFFF`, canvas `#F4F6F9`, Deep Navy `#081426`, and black `#000000`. Black lettering is 21:1 on white and 19.4:1 on canvas; white lettering is 18.45:1 on navy and 21:1 on black. Sideline Blue is 4.73:1 on white, 4.37:1 on canvas, 3.90:1 on navy, and 4.44:1 on black. Never use the black-text version on a dark background or the white-text version on a light background.
- **Club logos:** Get each club's logo from that workspace's branding (`logo_url`, `logo_dark_url`). Display a club logo separately, respecting the clear space of both marks. Club colors and club logos never recolor or replace the Sideline360 logo, which stays unchanged in every workspace.

## Typography

| Token             | Family         | Web size / line (rem) | Mobile size / line (pt) | Weight | Tracking | Uppercase |
| ----------------- | -------------- | --------------------- | ----------------------- | ------ | -------- | --------- |
| `display`         | Anton          | 3.5 / 4               | 40 / 48                 | 400    | 0.005em  | Yes       |
| `h1`              | Anton          | 2.5 / 3               | 32 / 40                 | 400    | 0.01em   | Yes       |
| `h2`              | Anton          | 2 / 2.5               | 28 / 36                 | 400    | 0.01em   | Yes       |
| `h3`              | Anton          | 1.5 / 2               | 22 / 28                 | 400    | 0.015em  | Yes       |
| `h4`              | Anton          | 1.25 / 1.75           | 20 / 28                 | 400    | 0.015em  | Yes       |
| `title`           | Inter          | 1.125 / 1.5           | 18 / 24                 | 700    | 0em      | No        |
| `body-lg`         | Inter          | 1.125 / 1.75          | 18 / 28                 | 400    | 0em      | No        |
| `body`            | Inter          | 1 / 1.5               | 16 / 24                 | 400    | 0em      | No        |
| `body-sm`         | Inter          | 0.875 / 1.25          | 14 / 20                 | 400    | 0em      | No        |
| `caption`         | Inter          | 0.75 / 1              | 12 / 16                 | 400    | 0.01em   | No        |
| `label`           | Inter          | 0.875 / 1.25          | 14 / 20                 | 600    | 0.01em   | No        |
| `mono`            | JetBrains Mono | 0.875 / 1.25          | 14 / 20                 | 400    | 0em      | No        |
| ~chip~            | Inter          | 0.875 / 1.25          | 14 / 20                 | 600    | 0em      | No        |
| ~marker~          | Inter          | 0.75 / 1              | 12 / 16                 | 600    | 0em      | No        |
| ~snackbar~        | Inter          | 0.875 / 1.25          | 14 / 20                 | 400    | 0em      | No        |
| ~snackbar-hint~   | Inter          | 0.875 / 1.25          | 14 / 20                 | 400    | 0em      | No        |
| ~snackbar-action~ | Inter          | 0.875 / 1.25          | 14 / 20                 | 700    | 0em      | No        |
| ~badge~           | Inter          | 0.75 / 1              | 12 / 16                 | 700    | 0em      | No        |

Anton is always uppercase at its native weight of 400; do not synthesize bold. Card titles, labels, and body copy use Inter. JetBrains Mono uses tabular numbers for scores, times, and financial data.

Mobile fonts ship through the `expo-font` config plugin according to ADR 0023. `nativeTextStyle()` selects named faces and omits `fontWeight`, because each face carries its own weight. Required faces: `Anton-Regular`, `Inter-Regular`, `Inter-SemiBold`, `Inter-Bold`, and `JetBrainsMono-Regular`. Add the JetBrains Mono files, license, and source record before building. Keep native font scaling enabled.

## Spacing, radius, elevation, and motion

- **Spacing:** 4px base. Scale: 0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80px (`--spacing-0`, `--spacing-1`, etc., numbered in units of 4px). Brand-kit aliases: `xs` 4, `sm` 8, `md` 16, `lg` 24, `xl` 32, `xxl` 48px.
- **Radius:** `sm` 6px (small badges), `md` 10px (inputs and buttons), `lg` 14px (cards), `xl` 20px (dialogs and large panels), `sheet` 24px (top corners of bottom sheets), `pill` 9999px (chips and avatars).
- **Borders:** 1px default, 2px strong. Dark and Owner themes also use borders to distinguish raised surfaces.

| Elevation | Light                                     | Dark and Owner                         | Android elevation |
| --------- | ----------------------------------------- | -------------------------------------- | ----------------- |
| `none`    | `none`                                    | `none`                                 | 0                 |
| `sm`      | `0px 1px 2px 0px rgba(8, 20, 38, 0.04)`   | `0px 1px 2px 0px rgba(0, 0, 0, 0.3)`   | 1                 |
| `md`      | `0px 4px 12px 0px rgba(8, 20, 38, 0.1)`   | `0px 4px 12px 0px rgba(0, 0, 0, 0.4)`  | 3                 |
| `lg`      | `0px 12px 24px 0px rgba(8, 20, 38, 0.16)` | `0px 12px 24px 0px rgba(0, 0, 0, 0.5)` | 6                 |
| `xl`      | `0px 24px 60px 0px rgba(8, 20, 38, 0.24)` | `0px 24px 60px 0px rgba(0, 0, 0, 0.6)` | 12                |

- **Z-index:** base 0, raised 10, sticky 100, dropdown 200, drawer 300, overlay 400, modal 500, toast 600, tooltip 700.
- **Motion:** See [Motion](#motion). Starting values, tuned in testing; owned by Interaction Designer.

## Motion

**All motion values are starting values, tuned in testing; owned by Interaction Designer.** Source: parent app motion spec v1. The existing `motion.easing` group corresponds to the spec's `motion.ease` group.

| Token                           | Value    |
| ------------------------------- | -------- |
| `motion.duration.instant`       | 0 ms     |
| `motion.duration.press-in`      | 80 ms    |
| `motion.duration.press-out`     | 150 ms   |
| `motion.duration.fast`          | 120 ms   |
| `motion.duration.standard`      | 220 ms   |
| `motion.duration.emphasised`    | 320 ms   |
| `motion.duration.exit`          | 200 ms   |
| `motion.duration.attention`     | 600 ms   |
| `motion.duration.min-loading`   | 300 ms   |
| `motion.duration.snackbar`      | 6000 ms  |
| `motion.duration.snackbar-a11y` | 10000 ms |
| `motion.duration.shimmer`       | 1200 ms  |
| `motion.delay.pending`          | 300 ms   |
| `motion.delay.loading`          | 400 ms   |
| `motion.delay.attention`        | 300 ms   |

| Easing                   | CSS and Reanimated cubic-bezier   |
| ------------------------ | --------------------------------- |
| `motion.easing.standard` | `cubic-bezier(0.2, 0, 0, 1)`      |
| `motion.easing.enter`    | `cubic-bezier(0.05, 0.7, 0.1, 1)` |
| `motion.easing.exit`     | `cubic-bezier(0.3, 0, 0.8, 0.15)` |
| `motion.easing.linear`   | `cubic-bezier(0, 0, 1, 1)`        |

| Spring                 | Reanimated `withSpring`                | CSS fallback                             |
| ---------------------- | -------------------------------------- | ---------------------------------------- |
| `motion.spring.snappy` | `{ duration: 300, dampingRatio: 0.9 }` | 220 ms `cubic-bezier(0.2, 0, 0, 1)`      |
| `motion.spring.gentle` | `{ duration: 450, dampingRatio: 1 }`   | 320 ms `cubic-bezier(0.2, 0, 0, 1)`      |
| `motion.spring.sheet`  | `{ duration: 400, dampingRatio: 0.9 }` | 320 ms `cubic-bezier(0.05, 0.7, 0.1, 1)` |

- **Press:** `motion.press.scale.button` = 0.97; `motion.press.scale.card` = 0.985. `motionPressState()` now returns only `{ scale }`. Apply the opaque pressed-color token when pressed; under reduced motion, change only the color. Removed `motion.press.opacity.button`, `motion.press.opacity.surface`, and `motion.reduced.surface-opacity` from JSON, CSS, and TypeScript. Remove uses of the old `opacity` return value when migrating. The optional fourth argument is retained only for call compatibility and is ignored.
- **Disabled:** `motion.disabled.opacity` = 0.50 is retained from the spec. Use the explicit disabled color tokens instead of applying this opacity to the whole control.
- **Attention:** `motion.attention.iterations` = 2, with `motion.delay.attention` = 300 ms. Highlight "Time changed" using `marker-time-changed-highlight`, then return to its normal marker color.
- **Legacy aliases:** `motion.duration.normal` aliases `standard`; `motion.duration.slow` aliases `emphasised` (now 320 ms, previously 300 ms).

```ts
import * as Reanimated from "react-native-reanimated";
import { createReanimatedMotion } from "./theme";

const motion = createReanimatedMotion(Reanimated);
const press = Reanimated.withTiming(0.97, motion.timing("press-in", "standard", reduced));
const settle = Reanimated.withSpring(0, motion.spring("snappy", reduced));
const fade = Reanimated.withTiming(1, motion.fade("standard", "standard", reduced));
```

**Reduced motion:** Web `prefers-reduced-motion: reduce` removes movement durations and scaling. Use `.sl-motion` for opacity-only 220 ms crossfades; `.sl-shimmer` becomes static and `.sl-attention` stops animating. Snackbar visibility timers remain unchanged. Reanimated movement and springs use `ReduceMotion.System`; only opacity crossfades may use `ReduceMotion.Never`. When reduced motion is enabled, set movement to its final position immediately and use a crossfade. Native sheets follow system reduced-motion behavior.

Locked parent-app behavior: "Can't make it" is one tap plus an Undo snackbar containing the hint; v1 has no row swiping; every sheet is a native edge-attached iOS sheet. Native sheets use system animation; `motion.spring.sheet` remains available only if a custom equivalent is ever needed.

## Grid and breakpoints

| Layout  | Viewport width   | Columns | Gutter | Outer margin | Max content width |
| ------- | ---------------- | ------- | ------ | ------------ | ----------------- |
| Mobile  | 0–767px          | 4       | 16px   | 16px         | 1280px            |
| Tablet  | 768–1023px       | 8       | 24px   | 24px         | 1280px            |
| Desktop | 1024–1439px      | 12      | 24px   | 32px         | 1280px            |
| Wide    | 1440px and above | 12      | 32px   | 48px         | 1440px            |

Center content within the maximum width. In the mobile app, use `react-native-safe-area-context`: add left/right device insets to the grid margin, use the top inset as top padding, and add 16pt below the bottom inset. `nativeSafeAreaPadding()` returns these values; apply them once to avoid doubling insets. Every touch target must be at least **44 × 44pt**, preferably with 8pt between adjacent targets.

## Parent-app state colors

Use these as `--color-<name>` in CSS or `theme.colors["<name>"]` in React Native. Owner Portal has corresponding values in `tokens.json`.

| Foreground / background                                      | Light                                | Dark                                 |
| ------------------------------------------------------------ | ------------------------------------ | ------------------------------------ |
| `button-primary-pressed-text` / `button-primary-pressed`     | `#FFFFFF` on `#0054CA` — **6.73:1**  | `#FFFFFF` on `#0054CA` — **6.73:1**  |
| `button-primary-disabled-text` / `button-primary-disabled`   | `#526075` on `#E2E8F0` — **5.18:1**  | `#A9BBD6` on `#162640` — **7.77:1**  |
| `on-accent-button` / `accent-button`                         | `#FFFFFF` on `#0069FD` — **4.73:1**  | `#FFFFFF` on `#0069FD` — **4.73:1**  |
| `on-accent-button` / `accent-button-hover`                   | `#FFFFFF` on `#005CDF` — **5.84:1**  | `#FFFFFF` on `#005CDF` — **5.84:1**  |
| `on-accent-button` / `accent-button-pressed`                 | `#FFFFFF` on `#0054CA` — **6.73:1**  | `#FFFFFF` on `#0054CA` — **6.73:1**  |
| `surface-pressed-text` / `surface-hover`                     | `#081426` on `#EDF1F6` — **16.26:1** | `#FFFFFF` on `#1B2C48` — **14.00:1** |
| `text-secondary` / `surface-hover`                           | `#334155` on `#EDF1F6` — **9.13:1**  | `#DCEAFF` on `#1B2C48` — **11.50:1** |
| `text-muted` / `surface-hover`                               | `#526075` on `#EDF1F6` — **5.63:1**  | `#A9BBD6` on `#1B2C48` — **7.18:1**  |
| `surface-pressed-text` / `surface-pressed`                   | `#081426` on `#E8EDF3` — **15.67:1** | `#FFFFFF` on `#223553` — **12.34:1** |
| `text-secondary` / `surface-pressed`                         | `#334155` on `#E8EDF3` — **8.80:1**  | `#DCEAFF` on `#223553` — **10.14:1** |
| `text-muted` / `surface-pressed`                             | `#526075` on `#E8EDF3` — **5.42:1**  | `#A9BBD6` on `#223553` — **6.32:1**  |
| `surface-disabled-text` / `surface-disabled`                 | `#526075` on `#F4F6F9` — **5.90:1**  | `#A9BBD6` on `#0F1D33` — **8.66:1**  |
| `chip-not-going-text` / `chip-not-going`                     | `#334155` on `#EDF1F6` — **9.13:1**  | `#DCEAFF` on `#1B2C48` — **11.50:1** |
| `chip-not-going-icon` / `chip-not-going`                     | `#334155` on `#EDF1F6` — **9.13:1**  | `#DCEAFF` on `#1B2C48` — **11.50:1** |
| `chip-not-going-border` / `chip-not-going`                   | `#6D7B8F` on `#EDF1F6` — **3.79:1**  | `#7189AA` on `#1B2C48` — **3.91:1**  |
| `chip-not-going-text` / `chip-not-going-pressed`             | `#334155` on `#E2E8F0` — **8.40:1**  | `#DCEAFF` on `#223553` — **10.14:1** |
| `chip-not-going-icon` / `chip-not-going-pressed`             | `#334155` on `#E2E8F0` — **8.40:1**  | `#DCEAFF` on `#223553` — **10.14:1** |
| `marker-time-changed-text` / `marker-time-changed`           | `#8F5700` on `#FDF1DC` — **5.32:1**  | `#FCD38D` on `#3A2A12` — **9.77:1**  |
| `marker-time-changed-text` / `marker-time-changed-highlight` | `#8F5700` on `#FBE3B8` — **4.75:1**  | `#FCD38D` on `#4D3514` — **8.09:1**  |
| `marker-time-changed-border` / `marker-time-changed`         | `#8F5700` on `#FDF1DC` — **5.32:1**  | `#FCD38D` on `#3A2A12` — **9.77:1**  |
| `marker-updated-text` / `marker-updated`                     | `#0052CC` on `#EAF2FF` — **6.06:1**  | `#BFDBFE` on `#16345F` — **8.74:1**  |
| `marker-updated-border` / `marker-updated`                   | `#0052CC` on `#EAF2FF` — **6.06:1**  | `#BFDBFE` on `#16345F` — **8.74:1**  |
| `snackbar-text` / `snackbar`                                 | `#FFFFFF` on `#081426` — **18.45:1** | `#FFFFFF` on `#1E3252` — **12.86:1** |
| `snackbar-hint` / `snackbar`                                 | `#DCEAFF` on `#081426` — **15.16:1** | `#DCEAFF` on `#1E3252` — **10.57:1** |
| `snackbar-action` / `snackbar`                               | `#9CCBFF` on `#081426` — **10.89:1** | `#BFDBFE` on `#1E3252` — **9.05:1**  |
| `snackbar-action` / `snackbar-action-pressed`                | `#9CCBFF` on `#162640` — **8.95:1**  | `#BFDBFE` on `#12213A` — **11.33:1** |
| `badge-text` / `badge`                                       | `#FFFFFF` on `#B83219` — **5.99:1**  | `#FFFFFF` on `#B83219` — **5.99:1**  |
| `badge` / `badge-ring`                                       | `#B83219` on `#FFFFFF` — **5.99:1**  | `#B83219` on `#FFFFFF` — **5.99:1**  |
| `badge` / `badge-ring-surface`                               | `#B83219` on `#FFFFFF` — **5.99:1**  | `#B83219` on `#FFFFFF` — **5.99:1**  |
| `badge-ring` / `brand-surface`                               | `#FFFFFF` on `#081426` — **18.45:1** | `#FFFFFF` on `#081426` — **18.45:1** |

- **Disabled:** Primary buttons use `button-primary-disabled` and `button-primary-disabled-text`; rows use `surface-disabled` and `surface-disabled-text`.
- **Neutral chip and markers:** `chip-not-going` is for "✕ Not going". `marker-time-changed` is amber, and `marker-time-changed-highlight` is the peak of its one-time highlight. The acknowledged `marker-updated` stays blue: `#0052CC` on `#EAF2FF` in Light and `#BFDBFE` on `#16345F` in Dark. Do not use grey for this marker. These component meanings remain fixed across club brands.
- **Snackbar:** Supports the message, hint, and underlined Undo action together.
- **Sheet scrim:** Light `#081426` at **45%** (`overlay` = `#08142673`). Dark and Owner use **black at 60%** (`#00000099`) for clearer separation from dark screens. `sheetScrim(theme)` returns the color and opacity. Native iOS sheets may control their own scrim.
- **Bell badge:** Use a 2px `badge-ring` on branded headers and `badge-ring-surface` on ordinary surfaces.
- **Organization themes:** `buildOrgTheme()` updates pressed buttons and accent buttons, including their text; tints pressed rows with the resolved club color; and uses a club color for Undo when it meets 4.5:1 on both snackbar states. Otherwise Undo uses the base theme color. The API returns all component color tokens in `derived.<mode>.component_colors`.

### Blue button and Electric Blue rule

- Text-bearing primary or accent buttons default to **`#0069FD` with white text (4.73:1)**. Organization buttons use the resolved accessible club button color returned by `buildOrgTheme()`.
- Hover and pressed states must get **darker, never lighter**. Default hover is `#005CDF` (**5.84:1**) and pressed is `#0054CA` (**6.73:1**), both with white text. For accessible light club colors with black text, reduce the amount of darkening if needed to retain 4.5:1.
- **`#0084FF` is limited to non-text accents:** icons, focus rings, highlights, and selected indicators, plus large text (at least 24px, or 18.66px bold). It must still reach 3:1 against its background. Never use it behind normal-size text.
- Use `accent-button`, `accent-button-hover`, `accent-button-pressed`, and `on-accent-button` for an accent-style text button. The legacy `on-accent` token maps to `on-accent-button`; do not use it to place normal text on Electric Blue.
- The separate Owner Portal retains its approved lime theme.

## Organization theming algorithm

`buildOrgTheme(primary, secondary, mode = "light")` is deterministic and works on web, mobile, and server. Club colors are accents only.

1. **Input and mode.** `effective_mode` always equals the requested mode. Resolve the requested mode from the user's saved preference, then the workspace default, then Light. Normalize valid hex colors to uppercase. A missing primary defaults to `#0069FD`; a missing secondary defaults to `#0084FF`. At runtime, invalid colors also use these defaults and produce a warning; API writes must reject invalid colors. If neither input is valid, or both equal the Sideline defaults, return the standard theme for the requested mode.
2. **Measurements.** For each sRGB channel, `v = channel / 255`. Linearize to `v / 12.92` if `v <= 0.04045`, otherwise `((v + 0.055) / 1.055) ^ 2.4`. Relative luminance is `L = 0.2126R + 0.7152G + 0.0722B`. Contrast is `(lighter L + 0.05) / (darker L + 0.05)`. AA requires **4.5:1 for text** and **3:1 for UI components**. Compare unrounded values.
3. **Classification.**
   - Dark: `L <= 0.10` (at least 7:1 against white).
   - Blue: exactly `#0069FD` or `#0084FF`, or HSL hue 190–250°, RGB chroma `(max - min) / 255 >= 0.16`, and `L <= 0.45`. Paler blues are treated as light colors.
4. **Base surfaces.** Always use the base Light or Dark theme for `bg`, `surface`, and `surface-raised`. Base text, surface borders, elevation, disabled states, and status colors also remain unchanged.
5. **Primary button.** Start with the club primary in either mode, including for dark clubs with silver, neutral, or dark secondary colors.
6. **Text on primary.** Prefer white whenever white reaches 4.5:1. Blue and dark fills allow **only white**. For other fills, use black if white fails and black reaches 4.5:1.
7. **Primary fallback.** Replace the primary button with Sideline Blue `#0069FD` and white text, and set `primary_fallback` to `true`, if either:
   - no permitted text color reaches 4.5:1; or
   - the club primary is below 3:1 against the active page, surface, or raised-surface background, such as dark navy in Dark mode or pale yellow in Light mode.

   There is no border-only exception for low-contrast club buttons. Render primary buttons with a 2px border using `primary-border`.
8. **Hover and pressed.** Mix the button 12% toward black for hover and 20% for pressed. For light club colors with black text, reduce the amount of darkening if needed to keep text contrast at least 4.5:1.
9. **Accent, links, and focus.** For the non-text accent, try the club secondary, then the club primary. Use the first with at least 3:1 against all three active surfaces. If neither passes, use Electric Blue `#0084FF` and set `accent_fallback` to `true`. For links, try primary, then secondary, requiring 4.5:1; otherwise use the base theme's link color. Focus uses `#0084FF` in both modes. Club tints on subtle and pressed surfaces are reduced when needed to preserve 3:1 focus and control-boundary contrast.
10. **Branding chrome and highlights.** Standalone branded headers and scoreboards use the club primary if it is dark, else the club secondary if it is dark, else the base Deep Navy. Their text is white. If the club branding color would put the focus ring below 3:1, darken that branding surface only as much as needed to reach 3:1. Subtle highlight backgrounds are tints of the resolved primary and accent colors and retain the base primary text color. The original secondary color remains available for decoration only.

## Workspace branding contract

Store these fields on `workspaces` or in a one-to-one `workspace_branding` table keyed by workspace ID, with tenant isolation.

| Field                   | Type                | Rules                                                                    |
| ----------------------- | ------------------- | ------------------------------------------------------------------------ |
| `brand_primary_hex`     | text, nullable      | `^#[0-9A-Fa-f]{6}$`; normalize to uppercase. Null means `#0069FD`.       |
| `brand_secondary_hex`   | text, nullable      | Same format. Null means `#0084FF`.                                       |
| `logo_url`              | HTTPS URL, nullable | Logo for light backgrounds.                                              |
| `logo_dark_url`         | HTTPS URL, nullable | Logo for dark backgrounds.                                               |
| `mark_url`              | HTTPS URL, nullable | Square mark for light backgrounds.                                       |
| `mark_dark_url`         | HTTPS URL, nullable | Optional square mark for dark backgrounds.                               |
| `theme_mode_default`    | enum, required      | `light` or `dark`; default `light`. `owner` is never a workspace option. |
| `version`, `updated_at` | integer, timestamp  | Server-managed; use for concurrency checks and cache invalidation.       |

Recommended implementation rules for Tech Lead and Backend:

- **Colors:** Accept only opaque six-digit hex. Reject shorthand, alpha, named colors, and CSS expressions. Save low-contrast club colors as supplied and return derived fallback warnings. Clients cannot write derived fields.
- **Logo files:** Transparent PNG or sanitized SVG only; maximum 1 MB per file. Check actual file content, not just extension or supplied MIME type. PNG must contain transparent pixels; reject animated files.
- **Dimensions:** Full logo at least 480 × 120px; square mark at least 256 × 256px with a 1:1 aspect ratio. Maximum 4096px on either side. SVG requires a valid positive `viewBox`; apply the same minimums to its width and height or `viewBox`. Display proportionally without cropping or stretching.
- **SVG safety:** Remove scripts, event handlers, foreign objects, and external references. Generate a PNG rendition for mobile clients that do not render SVG.
- **URLs:** Accept uploaded assets and return server-issued HTTPS URLs. Reject arbitrary external URLs and data URLs. Store durable storage keys under the owning workspace.
- **Logo fallback:** If the variant for the current background is missing, place the other uploaded variant on a contrasting neutral plate, or omit the club logo.
- **Derived values:** Compute **server-side** with this same function and return resolved themes for both requested modes. Clients may use the same function for unsaved previews and offline rendering. Include `algorithm_version` and recompute when branding or the algorithm changes. Cache derived JSON optionally.
- **User preference:** Store each user's Light/Dark preference separately. The user's preference takes priority over the workspace default. The server evaluates both Light and Dark; the client selects the result matching the resolved mode.
- **Surface fields:** `background_hex`, `surface_hex`, and `surface_raised_hex` always return the base theme's colors. Do not store or return `use_dark_surface`. `primary_fallback` indicates replacement of the primary button; `accent_fallback` indicates replacement of the accent. Branding chrome uses `brand_surface_hex` and `on_brand_surface_hex` only on dedicated branded elements. Recompute cached derived themes created before algorithm version 1.4.0. `component_colors` contains the resolved parent-app component colors and control-boundary colors.

Example `GET /workspaces/:workspace_id/branding` (component colors abbreviated here; see `example-workspace-branding.json` for the complete generated payload):

```json
{
  "workspace_id": "8f3c2a10-6b4e-4d71-9a52-1c7e0b9d4f20",
  "branding": {
    "brand_primary_hex": "#0F2A56",
    "brand_secondary_hex": "#C0C0C0",
    "logo_url": "https://cdn.example.com/workspaces/8f3c2a10/logo-light.png",
    "logo_dark_url": "https://cdn.example.com/workspaces/8f3c2a10/logo-dark.png",
    "mark_url": "https://cdn.example.com/workspaces/8f3c2a10/mark.svg",
    "mark_dark_url": "https://cdn.example.com/workspaces/8f3c2a10/mark-dark.svg",
    "theme_mode_default": "light",
    "version": 3,
    "updated_at": "2026-12-29T01:30:00Z",
    "derived": {
      "light": {
        "algorithm_version": "1.4.0",
        "requested_mode": "light",
        "effective_mode": "light",
        "rule": "club-colors",
        "primary_hex": "#0F2A56",
        "primary_hover_hex": "#0D254C",
        "primary_pressed_hex": "#0C2245",
        "primary_border_hex": "#0F2A56",
        "on_primary_hex": "#FFFFFF",
        "accent_hex": "#0F2A56",
        "on_accent_hex": "#FFFFFF",
        "link_hex": "#0F2A56",
        "focus_ring_hex": "#0084FF",
        "background_hex": "#F4F6F9",
        "surface_hex": "#FFFFFF",
        "surface_raised_hex": "#FFFFFF",
        "brand_surface_hex": "#0F2A56",
        "on_brand_surface_hex": "#FFFFFF",
        "primary_fallback": false,
        "accent_fallback": false,
        "contrast_ratio": 14.13,
        "warnings": ["Accent: secondary club color is below 3:1; club primary used instead."],
        "component_colors": {
          "button-primary-pressed": "#0C2245",
          "surface-pressed": "#E6EBF1",
          "accent-button": "#0F2A56",
          "snackbar-action": "#C0C0C0",
          "border-subtle": "#E2E8F0",
          "border-control": "#838FA1"
        }
      },
      "dark": {
        "algorithm_version": "1.4.0",
        "requested_mode": "dark",
        "effective_mode": "dark",
        "rule": "club-colors",
        "primary_hex": "#0069FD",
        "primary_hover_hex": "#005CDF",
        "primary_pressed_hex": "#0054CA",
        "primary_border_hex": "#0069FD",
        "on_primary_hex": "#FFFFFF",
        "accent_hex": "#C0C0C0",
        "on_accent_hex": "#FFFFFF",
        "link_hex": "#C0C0C0",
        "focus_ring_hex": "#0084FF",
        "background_hex": "#081426",
        "surface_hex": "#0F1D33",
        "surface_raised_hex": "#162640",
        "brand_surface_hex": "#0F2A56",
        "on_brand_surface_hex": "#FFFFFF",
        "primary_fallback": true,
        "accent_fallback": false,
        "contrast_ratio": 4.73,
        "warnings": [
          "Primary button: club color is below 3:1 against surrounding surfaces; Sideline Blue used."
        ],
        "component_colors": {
          "button-primary-pressed": "#0054CA",
          "surface-pressed": "#1F3961",
          "accent-button": "#0069FD",
          "snackbar-action": "#C0C0C0",
          "border-subtle": "#29405F",
          "border-control": "#5C759B"
        }
      }
    }
  }
}
```

`PATCH /workspaces/:workspace_id/branding` accepts only writable fields plus the expected `version`, and returns the updated branding object. Clear the previous organization theme when switching workspaces.

## Drift found in live portal

Inspected `https://sideline360-portal.apps.grok.bot` (`index-Cs8tM7JN.css` and `index-CGFwsTqK.js`) on December 28, 2026.

- **Neutrals:** Live backgrounds are `#F8FAFC`, `#F5F7FA`, and `#EEF2F7`, rather than `#F4F6F9`. Live muted text is `#64748B`, rather than `#526075`. The approved border `#E2E8F0` matches.
- **Blue:** Main light-mode blue matches `#0069FD`. Dark mode changes `--blue` to `#3B82F6` and `--electric` to `#0069FD`. Live blue buttons hover to `#0084FF`, reducing white-text contrast to 3.66:1. **Required fix:** replace this hover with `--color-primary-hover` (`#005CDF`) and pressed state with `--color-primary-pressed` (`#0054CA`); both retain white text above 4.5:1. This package defines the fix; the live portal still needs the frontend change.
- **Status:** Live tokens use danger `#DC2626`, success `#157A3A`, and warning `#B45309`; other pages use additional status colors. None of the approved SidelineTrack status values appeared in the live bundles.
- **Typography:** Live CSS frequently uses 10–13.5px text, including fractional sizes and some text as small as 8.5px. It uses system monospace fonts instead of JetBrains Mono and also loads Great Vibes. Anton and Inter are present.
- **Layout:** Live spacing includes many off-grid values such as 5, 6, 7, 9, 10, 11, and 14px, and numerous radii. This package retains the live 10px control and 14px card radii. Live breakpoints include 560, 640, 720, 900, 980, 1100, 1180, and 1500px.
- **Club theming:** The live algorithm uses different brightness heuristics, falls back to the example Oakridge club colors for invalid input, and assigns white text to `#0084FF` accents despite failing AA.
- **Theme selectors:** The live portal uses `.dark` and page-specific overrides; migrate these to `data-theme`.
- **Mobile repository:** The local repository snapshot still uses a light-only Manrope theme by default. Anton and Inter are bundled, but JetBrains Mono is not.

## Verification

`tsc --strict` compiled `theme.ts` successfully. All four requested cases passed in both Light and Dark modes, including checks that the effective mode matches the requested mode and that button text meets AA contrast. Additional checks covered the three base themes, the approved Owner Portal palette, 1,200 further organization theme combinations, invalid inputs, and clearing organization overrides for Owner Portal.

| Case                | Club primary / secondary | Requested → effective | Background | Button    | Text      | Contrast | Accent    | Primary fallback |
| ------------------- | ------------------------ | --------------------- | ---------- | --------- | --------- | -------- | --------- | ---------------- |
| Bright club color   | `#16A34A` / `#081426`    | light → light         | `#F4F6F9`  | `#16A34A` | `#000000` | 6.37:1   | `#081426` | false            |
| Bright club color   | `#16A34A` / `#081426`    | dark → dark           | `#081426`  | `#16A34A` | `#000000` | 6.37:1   | `#16A34A` | false            |
| Dark navy + silver  | `#0F2A56` / `#C0C0C0`    | light → light         | `#F4F6F9`  | `#0F2A56` | `#FFFFFF` | 14.13:1  | `#0F2A56` | false            |
| Dark navy + silver  | `#0F2A56` / `#C0C0C0`    | dark → dark           | `#081426`  | `#0069FD` | `#FFFFFF` | 4.73:1   | `#C0C0C0` | true             |
| Dark + dark         | `#0F2A56` / `#3B0A45`    | light → light         | `#F4F6F9`  | `#0F2A56` | `#FFFFFF` | 14.13:1  | `#3B0A45` | false            |
| Dark + dark         | `#0F2A56` / `#3B0A45`    | dark → dark           | `#081426`  | `#0069FD` | `#FFFFFF` | 4.73:1   | `#0084FF` | true             |
| Low-contrast yellow | `#FFFF00` / `#FFFFFF`    | light → light         | `#F4F6F9`  | `#0069FD` | `#FFFFFF` | 4.73:1   | `#0084FF` | true             |
| Low-contrast yellow | `#FFFF00` / `#FFFFFF`    | dark → dark           | `#081426`  | `#FFFF00` | `#000000` | 19.55:1  | `#FFFFFF` | false            |

Additional verification: 450 contrast assertions for parent-app state colors across Light, Dark, Owner, and six organization themes in both Light and Dark modes, plus motion and reduced-motion checks.

Additional verification for control boundaries: 1,178 contrast assertions across the same 15 themes, plus checks that generated CSS, TypeScript theme values, and the API payload agree.

Additional verification for opaque pressed states: 1,363 contrast assertions and 172 focus-ring checks against parent surfaces across 29 base and organization themes, plus sheet radius, focus dimensions, and opacity-free press motion.

## Changelog — Dec 28, 2026

- **User-controlled mode:** Every club now respects the user's Light/Dark mode and keeps the base theme's backgrounds and surfaces. Club colors apply only to buttons, accents, highlights, and branding chrome. Low-contrast club buttons and accents fall back to Sideline colors. Removed `use_dark_surface` from the derived API payload; algorithm version is now 1.1.0.
- **Owner Portal palette approved:** Jason confirmed background `#0B0D10`, surface `#12151A`, lime `#84CC16`, and accent `#A3E635`, with the existing raised surface, border, and dark text on lime.
- **Dec 28, 2026 — motion + parent-app state tokens:** Adopted the Interaction Designer's starting motion values and reduced-motion behavior, added parent-app state, chip, marker, snackbar, scrim, and badge tokens, and restricted Electric Blue to non-text accents and large text.
- **Dec 28, 2026 — control boundary contrast:** Separated decorative `border.subtle` from interactive `border.control`. Added accessible input, checkbox, radio, and toggle boundaries and their hover, focus, error, and disabled states for Light, Dark, and Owner. Set Light and Dark focus rings, including organization themes, to `#0084FF`. Package and algorithm version: 1.3.0.
- **Dec 28, 2026 — opaque pressed states, sheet radius, focus width:** Added opaque pressed tokens for tinted and neutral controls, chips, segments, tabs, list rows, and dark heroes and headers, including organization themes. Removed press opacity from `motionPressState()` and deleted the press-opacity tokens. Set `radius.sheet` to 24, keeping `radius.xl` at 20. Set the focus ring to 3 with a mandatory offset of 2. The Updated marker remains blue. Package and algorithm version: 1.4.0.
- **Dec 28, 2026 — logo assets:** Added the approved lockup, S mark, and wordmark PNGs for light and dark backgrounds, with logo tokens and usage rules. Package version: 1.5.0.
- **Dec 28, 2026 — SVG logo approved as canonical (Jason)**
