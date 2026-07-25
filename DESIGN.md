---
version: "alpha"
name: Pedie Unified Design System
description: >
  The single source of truth for Pedie's design tokens: a semantic, dark/light
  token contract shared across one Next app via src/app/globals.css +
  src/components/ui. The /elpida admin area is the reference implementation; the
  storefront routes are transitioning. Components reference semantic tokens
  only, so one theme edit rebrands app-wide.

compliance:
  admin: "Compliant — reference implementation of this contract."
  storefront: "Legacy — knowingly in violation until its rebrand phase."

# ── Primitive ramps (source colors; affix-free hue-stop names) ──────────────
brand-emerald:
  50: "#eafaec"
  100: "#d5f6d8"
  200: "#abedb2"
  300: "#82e38b"
  400: "#58da65"
  500: "#2ed13e" # brand anchor
  600: "#25a732"
  700: "#1c7d25"
  800: "#125419"
  900: "#092a0c"
  950: "#061d09"
neutral:
  50: "#f7f8f8"
  100: "#eceeed"
  200: "#dde1df"
  300: "#c3c9c6"
  400: "#9aa19d"
  500: "#717975"
  600: "#565d59"
  700: "#3f4542"
  800: "#282c2a"
  900: "#161917"
  950: "#0d0f0e"
state:
  red-500: "#ef4444"
  red-600: "#dc2626"
  amber-500: "#f59e0b"
  amber-600: "#d97706"
  blue-500: "#3b82f6"
  blue-600: "#2563eb"

# ── Semantic tokens (what components reference). Value = [light, dark] ───────
semantic:
  background: ["#ffffff", "#000000"] # dark = true-black canvas
  foreground: ["#0d0f0e", "#f7f8f8"]
  card: ["#ffffff", "#0d0f0e"] # dark = near-black elevated surface
  card-foreground: ["#0d0f0e", "#f7f8f8"]
  popover: ["#ffffff", "#0d0f0e"]
  popover-foreground: ["#0d0f0e", "#f7f8f8"]
  primary: ["#2ed13e", "#2ed13e"]
  primary-foreground: ["#06210a", "#06210a"]
  secondary: ["#eceeed", "#161917"]
  secondary-foreground: ["#282c2a", "#eceeed"]
  muted: ["#f6f7f7", "#161917"]
  muted-foreground: ["#717975", "#9aa19d"]
  accent: ["#eafaec", "#0c2410"]
  accent-foreground: ["#1c7d25", "#82e38b"]
  border: ["#dde1df", "#282c2a"]
  input: ["#dde1df", "#282c2a"]
  ring: ["#25a732", "#2ed13e"]
  destructive: ["#dc2626", "#ef4444"]
  destructive-foreground: ["#ffffff", "#f7f8f8"]
  warning: ["#f59e0b", "#fbbf24"]
  warning-foreground: ["#0d0f0e", "#0d0f0e"]
  info: ["#2563eb", "#60a5fa"]
  info-foreground: ["#ffffff", "#0d0f0e"]
  success: ["#25a732", "#2ed13e"] # success reuses the brand green
  success-foreground: ["#ffffff", "#06210a"]
chart: ["#2ed13e", "#2563eb", "#f59e0b", "#8b5cf6", "#14b8a6"]
sidebar:
  background: ["#f7f8f8", "#0d0f0e"]
  foreground: ["#282c2a", "#eceeed"]
  border: ["#dde1df", "#282c2a"]
  accent: ["#eafaec", "#0c2410"]
  primary: ["#25a732", "#2ed13e"]
  ring: ["#25a732", "#2ed13e"]

typography:
  display:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 3rem
    fontWeight: 800
    lineHeight: 1.1
  h1:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 2.25rem
    fontWeight: 800
    lineHeight: 1.1
  h2:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 1.875rem
    fontWeight: 700
    lineHeight: 1.2
  h3:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 1.5rem
    fontWeight: 700
    lineHeight: 1.2
  body-sm:
    fontFamily: "Inter"
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: "Inter"
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter"
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.4
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5

radius:
  base: 8px # --radius 0.5rem — the default (admin is a dense tool)
  legacy-section: 40px # deprecated storefront squircle (until rebrand)
  legacy-card: 24px # deprecated
  legacy-input: 16px # deprecated
  legacy-pill: 9999px # retained for true pills/badges

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  "2xl": 48px
---

## Overview

This is the **single, unified** design-token contract for Pedie. The whole app
draws from **one** shared theme in `src/app/globals.css` (CSS variables — a
single `:root` + `.dark`, stored in oklch), with the shadcn primitives in
`src/components/ui`. Components reference **semantic tokens only** (`--primary`,
`--background`, `--card`, …), never raw hex — so flipping the theme rebrands the
whole product from one place.

- The **`/elpida` admin area** is the **reference implementation** of this
  contract, built ground-up on shadcn/ui with the correct tokens from day one.
- The **storefront routes** still ship the **legacy** system (liquid glass,
  squircle radii, the old `#22c55e` green). Knowingly non-compliant; they
  migrate at the rebrand — see
  [Transition & Compliance](#transition--compliance).

> Legacy `pedie-` prefixed color strings and raw hex in component code remain
> **forbidden**. Values resolve through semantic tokens; primitives use
> affix-free hue-stop names (`--emerald-500`, `--neutral-200`).

---

## Transition & Compliance

> [!IMPORTANT] **DEPRECATION NOTICE.** This document was revamped to the unified
> token contract during the admin (`v0.0.0-alpha.3`) build. The **storefront has
> not yet been migrated** and is therefore, by design, **in violation** of this
> spec until its dedicated rebrand phase (tracked in
> `openwiki/architecture/admin.md` → phasing, and on the ROADMAP after the admin
> milestone).

| App                    | Status                    | Notes                                                                                                                                                                                                                                |
| :--------------------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/elpida` (admin area) | **Compliant**             | Reference implementation; shadcn/ui + these tokens.                                                                                                                                                                                  |
| storefront routes      | **Legacy (in violation)** | Old glass/squircle/`#22c55e` system, documented under [Legacy storefront system](#legacy-storefront-system-deprecated). Migrates by swapping its theme — components are semantic-token based, so it is a values swap, not a rewrite. |

The previous "dual-viewport" model — a flat **monochrome** admin scoped inside
the storefront via an `.admin-workspace` class — is **retired**. The admin is
now a **distinct route group** (`app/(elpida)`) with its own chromatic,
dark/light shadcn system; it is not a scoped monochrome skin of the storefront.

---

## Colors

The palette is one brand hue (dark-emerald) over a near-neutral gray ramp, with
four semantic states. It is designed to read from **pure white** (light) to
**true black** (dark).

### Brand — dark-emerald

`--primary` = emerald **500 `#2ed13e`**, used as a **fill with near-black text**
(excellent contrast) and for focus rings. For green **text on white**, use
emerald **600/700** — the 500 fails text contrast on white. The full ramp
(50→950) is in the frontmatter.

### Neutrals

A near-neutral gray carrying a _whisper_ of green so surfaces feel cohesive with
the brand rather than clinically cool. Drives backgrounds, text, borders, and
muted surfaces.

### Surfaces — true-black canvas, near-black elevation

- **Light:** `background` pure white `#ffffff`; cards/popovers white, separated
  by `border` and subtle shadow.
- **Dark:** `background` **true black `#000000`** (great on OLED); every raised
  surface (cards, popovers, sidebar) sits on **near-black `#0d0f0e`→`#161917`**,
  so elevation reads and there is no halation. Foreground is near-white
  `#f7f8f8`, never pure white, to soften glare.

### Semantic states

`destructive` (red), `warning` (amber), `info` (blue), and `success` (= the
brand emerald). Fills use the 600 anchors in light for AA; brighter 400-level
variants are used for text/icons on the dark canvas. `--chart-1..5` give
hue-separated series colors; the `sidebar` group tints the nav rail.

---

## Typography

Two families cover every context. **Plus Jakarta Sans** handles display and
headings (700–800); **Inter** handles body, controls, and labels. System
monospace is reserved for tabular data.

`font-mono` is **mandatory** for prices, stock quantities, countdowns, SKUs, and
IMEI/serial identifiers — it preserves columnar alignment and prevents layout
shift on value updates.

---

## Shape & Radius

`--radius` (`radius.base`, **8px / 0.5rem**) is the default across the admin — a
tighter, denser register appropriate to a data tool. `legacy-pill` (`9999px`) is
retained for true pills/badges. The storefront squircle tiers
(`legacy-section`/`card`/`input`) are **deprecated** and apply only to the
un-migrated storefront.

**Nesting rule (unchanged):** an inner element's radius must be at least one
step smaller than its parent minus padding —
`radius(inner) ≤ radius(parent) − padding(inner)` — to avoid corner-clipping
artifacts.

---

## Elevation & Depth

The admin conveys hierarchy through **opaque near-black surfaces + hairline
borders + restrained shadow**, not translucency. Raised surfaces step up the
neutral ramp (`#0d0f0e` → `#161917` → `#282c2a` borders). Backdrop blur / glass
is reserved strictly for transient overlays (modals, menus, drawers), never for
persistent chrome (sidebars, headers, panels).

---

## Do's and Don'ts

### Do

- Resolve every visual value through a **semantic token** (`--primary`,
  `--card`, `--muted-foreground`), never a raw hex, in component code or
  Tailwind utilities.
- Keep the theme in **`src/app/globals.css`** so a single edit rebrands the
  whole app.
- Use `font-mono` for all numeric/identifier data.
- On dark, keep the canvas true-black and lift raised surfaces to near-black.
- Use emerald **600/700** for green text on light; reserve **500** for fills.

### Don't

- Introduce a second source of color truth, or raw hex / legacy `pedie-`
  strings.
- Let the storefront import admin code (`lib/admin`, `components/admin`, or the
  `(elpida)` group) — the import-boundary lint rule forbids it. (See
  `openwiki/architecture/admin.md` → separation rules.)
- Use pure `#000` for text areas or `#fff` foreground on dark (halation/glare).
- Apply glass to persistent admin chrome.
- Reintroduce the retired `.admin-workspace` monochrome model.

---

## Legacy storefront system (deprecated)

Retained only as a map for maintaining the un-migrated storefront until its
rebrand. **Do not extend this; do not apply it to the `(elpida)` admin area.**

- **Palette:** primary `#22c55e`; background/surface-sunken `#f5f5f7`; surface
  `#ffffff`; surface-variant `#e8e8ed`; border `#e2e8f0`; ink `#1d1d1f`;
  ink-muted `#86868b`. Condition badges: new `#0d9488`, premium `#7c3aed`,
  excellent `#22c55e`, good `#0284c7`, acceptable `#d97706`, for-parts
  `#64748b`.
- **Glass:** five utilities (`glass`, `glass-depth`, `glass-search`,
  `glass-footer`, `glass-inverse`) providing translucency + blur. Text on glass
  used `ink`/`ink-muted` only.
- **Squircles:** section 40 / card 24 / input 16 / pill 9999.

At the storefront rebrand, these are replaced by the unified tokens above and
this section is deleted.

---

## See Also

- [Admin Workspace Architecture](openwiki/architecture/admin.md) — the admin
  spec that consumes this contract (stack, modules, phasing, separation rules).
- [Application Architecture Overview](openwiki/architecture/overview.md) —
  rendering patterns and import boundaries.
