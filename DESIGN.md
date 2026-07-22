---
version: "alpha"
name: Pedie 2.0
description: >
  Dual-viewport design system: premium consumer storefront built on liquid glass
  and generous curves, paired with a high-density flat monochrome admin
  workspace sandboxed via CSS scope isolation.

colors:
  primary: "#22c55e"
  background: "#f5f5f7"
  surface: "#ffffff"
  surface-sunken: "#f5f5f7"
  surface-variant: "#e8e8ed"
  border: "#e2e8f0"
  ink: "#1d1d1f"
  ink-muted: "#86868b"
  error: "#ef4444"
  success: "#16a34a"
  warning: "#f59e0b"
  info: "#3b82f6"
  condition-new: "#0d9488"
  condition-premium: "#7c3aed"
  condition-excellent: "#22c55e"
  condition-good: "#0284c7"
  condition-acceptable: "#d97706"
  condition-for-parts: "#64748b"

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

rounded:
  section: 40px
  card: 24px
  input: 16px
  pill: 9999px
  admin: 8px

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  "2xl": 48px

components:
  # ── Storefront Buttons ──────────────────────────────────────────
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-primary-pressed:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
  button-premium:
    backgroundColor: "#1e293b"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-inverse:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 12px
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px

  # ── Storefront Product Card ─────────────────────────────────────
  product-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
  product-card-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.card}"
  product-card-image:
    rounded: "{rounded.input}"

  # ── Storefront Glass Surfaces ───────────────────────────────────
  glass:
    backgroundColor: "rgba(255, 255, 255, 0.72)"
    rounded: "{rounded.card}"
  glass-depth:
    backgroundColor: "rgba(255, 255, 255, 0.72)"
    rounded: "{rounded.section}"
  glass-search:
    backgroundColor: "rgba(255, 255, 255, 0.60)"
    rounded: "{rounded.input}"
  glass-footer:
    backgroundColor: "rgba(255, 255, 255, 0.60)"
    rounded: "{rounded.section}"
  glass-inverse:
    backgroundColor: "rgba(0, 0, 0, 0.60)"
    rounded: "{rounded.card}"

  # ── Admin Workspace ─────────────────────────────────────────────
  admin-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.admin}"
  admin-header:
    backgroundColor: "{colors.surface}"
    height: "56px"
  admin-sidebar-expanded:
    width: "240px"
  admin-sidebar-collapsed:
    width: "56px"
  admin-drawer:
    backgroundColor: "{colors.surface}"
    width: "35%"
---

## Overview

Pedie 2.0 operates on a strict **dual-viewport model**. The consumer-facing
storefront and the internal admin workspace are visually distinct environments
that must never leak styles across scope boundaries.

The storefront conveys a premium retail atmosphere through translucency,
generous curvature, and coordinated motion. The admin workspace prioritizes
information density, scan speed, and instantaneous interaction on flat opaque
surfaces.

All design tokens resolve semantically through `@theme` and `@utility`
directives inside `src/app/globals.css`. Legacy `pedie-` prefixed color strings
are forbidden in the codebase.

---

## Colors

The storefront palette is grounded in high-contrast neutrals with a single green
accent. The admin workspace is monochrome — color appears only in status
indicators and destructive-action confirmations.

### Core Palette

- **Primary (#22c55e):** Storefront green. Used for CTAs, active states, and the
  footer ambient glow. The sole accent driving interaction across the
  storefront.
- **Background / Surface-Sunken (#f5f5f7):** Cool gray page foundation. Used
  interchangeably for page backgrounds and recessed container fills.
- **Surface (#ffffff):** Pure white for cards, modals, panels, and drawer
  sheets.
- **Surface-Variant (#e8e8ed):** Secondary panels, dividers, and de-emphasized
  container fills.
- **Border (#e2e8f0):** Default border color across all surface types.
- **Ink (#1d1d1f):** Primary text. Near-black with no chromatic cast.
- **Ink-Muted (#86868b):** Secondary text — labels, captions, metadata,
  placeholder content.

### Semantic Status Colors

- **Error (#ef4444):** Destructive actions, validation failures, critical
  alerts.
- **Success (#16a34a):** Completion states, positive confirmations.
- **Warning (#f59e0b):** Caution states, non-blocking issues.
- **Info (#3b82f6):** Informational callouts, neutral highlights.

### Condition Badge Colors

Each device condition tier carries a distinct hue for instant visual
classification in both grid and table views:

- **New (#0d9488):** Teal.
- **Premium (#7c3aed):** Violet.
- **Excellent (#22c55e):** Green (matches primary).
- **Good (#0284c7):** Sky blue.
- **Acceptable (#d97706):** Amber.
- **For Parts (#64748b):** Slate gray.

---

## Typography

Two families cover all surface contexts. Plus Jakarta Sans handles display and
headings; Inter handles body, controls, and labels. System monospace is reserved
for tabular numerical data.

### Display & Headings — Plus Jakarta Sans

Used exclusively for the storefront. Restricted to bold (700) and extra-bold
(800) weights, sized from `h3` (1.5rem) through `display` (3rem). These tokens
map to the `heading` CSS variable in Tailwind configuration.

### Body & Controls — Inter

The default for all descriptive text, titles, menu items, and interactive
controls. Standardized at `body-sm` (0.875rem) and `body-md` (1rem) with regular
weight. Labels use medium weight (500) at `body-sm` size. All body text renders
in `{colors.ink}` or `{colors.ink-muted}` depending on emphasis level.

### Monospace — Tabular Data

`font-mono` is **mandatory** for price tags, stock quantities, countdown clocks,
and SKU identifiers. Monospace preserves columnar alignment in dense tabular
layouts and prevents layout shift during dynamic value updates.

---

## Layout

### Storefront Layout

The storefront uses generous spacing on the `{colors.background}` foundation.
Bento-style hero containers and product grids rely on the `spacing` scale
(4px–48px) for consistent rhythm. The squircle radius system (see
[Shapes](#shapes)) rounds all major containers.

### Admin Workspace — 4-Zone Shell

All administrative routes are wrapped in an `.admin-workspace` CSS class
injected at the layout root of the admin route group. This wrapper scopes all
token overrides and layout rules to prevent leakage into the storefront.

The admin shell divides into four zones:

| Zone | Name                         | Component Token                                      | Description                                                                                              |
| :--- | :--------------------------- | :--------------------------------------------------- | :------------------------------------------------------------------------------------------------------- |
| 1    | Sidebar                      | `admin-sidebar-expanded` / `admin-sidebar-collapsed` | CSS-collapsible navigation panel. Expanded: 240px. Collapsed: 56px icon-only.                            |
| 2    | Global Top Header            | `admin-header`                                       | Fixed-height (56px) horizontal bar housing `Cmd+K` global search and action triggers.                    |
| 3    | Main Workspace Stage         | `admin-panel`                                        | Primary `overflow-y-auto` viewport containing contextual `<Breadcrumbs>` and `<AdminTableCard>` content. |
| 4    | Right-Side Contextual Drawer | `admin-drawer`                                       | Slide-out detail review and quick-edit panel (~35% width). Triggered on table row double-click.          |

---

## Elevation & Depth

The storefront creates hierarchy through **translucency** rather than shadow
elevation. Five glass utility classes provide context-appropriate depth cues.
All are defined as semantic utilities in `globals.css`.

### Glass Variants

| Component Token | Backdrop Blur | Backdrop Saturation | Border                 | Shadow / Glow                      |
| :-------------- | :------------ | :------------------ | :--------------------- | :--------------------------------- |
| `glass`         | 24px          | 150%                | 1px specular highlight | Standard drop shadow               |
| `glass-depth`   | 24px          | 150%                | 1px specular highlight | Heavy dropdown shadow (nav header) |
| `glass-search`  | 12px          | 100%                | 1px highlight border   | Inset shadow (sunken inputs)       |
| `glass-footer`  | 16px          | 100%                | 1px specular highlight | Green upward ambient glow          |
| `glass-inverse` | 24px          | 120%                | 1px highlight border   | Dark translucent overlay           |

### Glass Text Contrast

Text rendered over any `.glass` surface **must** use `{colors.ink}` or
`{colors.ink-muted}` to maintain WCAG-compliant contrast regardless of backdrop
content. These are the only permitted text colors on glass.

### Admin Exception

The admin workspace renders on solid, opaque panels (`{colors.surface}`).
Backdrop blur and `.glass` highlights are reserved strictly for transient
modals, menus, and drawer sheets within the admin context.

---

## Shapes

The storefront uses a four-tier squircle radius system. Radius assignments are
semantic — selected by element role, not by ad-hoc visual preference.

| Tier | Token               | Radius | Application                              |
| :--- | :------------------ | :----- | :--------------------------------------- |
| 1    | `{rounded.section}` | 40px   | Major sections, bento hero containers    |
| 2    | `{rounded.card}`    | 24px   | Product cards, modals, drawers           |
| 3    | `{rounded.input}`   | 16px   | Card images, input fields, form controls |
| 4    | `{rounded.pill}`    | 9999px | Interactive badges, CTA pills            |

### Nesting Rule

Inner nested elements must use a radius at least one tier smaller than their
parent container. This prevents visual clipping artifacts where rounded corners
meet:

    Radius(inner) ≤ Radius(parent) − Padding(inner)

**Example:** A `{rounded.card}` (24px) container with 16px internal padding must
use at most `{rounded.input}` (16px) on its children.

### Admin Override

The admin workspace caps all border radii at `{rounded.admin}` (8px) across
every block, border, and control. The storefront squircle tiers do not apply.

---

## Components

### Buttons

Six button variants serve distinct emphasis levels across the storefront. All
variants use `{rounded.pill}` for their corner radius.

| Component Token    | Fill               | Text Color           | Use Case                          |
| :----------------- | :----------------- | :------------------- | :-------------------------------- |
| `button-primary`   | `{colors.primary}` | `#ffffff`            | High-emphasis CTA                 |
| `button-premium`   | `#1e293b`          | `#ffffff`            | Secondary CTA on light surfaces   |
| `button-inverse`   | `#ffffff`          | `{colors.ink}`       | CTA on dark/glass backgrounds     |
| `button-secondary` | transparent        | `{colors.ink}`       | Medium-emphasis, bordered outline |
| `button-ghost`     | transparent        | `{colors.ink-muted}` | Low-emphasis, tertiary actions    |

**Active press:** All buttons apply `active:scale-95` on pointer-down for
tactile feedback. The scale snap is instantaneous — no transition duration.
Refer to `button-primary-pressed` for the token-level representation of the
pressed state.

### Product Cards

Product cards use `{rounded.card}` on `{colors.surface}` backgrounds with
`{spacing.lg}` internal padding. Card images sit inside a nested
`{rounded.input}` frosted child box.

**Hover physics:** Product cards execute coordinated micro-interactions on
hover. All children animate as a group (via Tailwind `group` / `group-hover`):

| Element          | Hover Behavior                                            |
| :--------------- | :-------------------------------------------------------- |
| Card container   | Translates upward 4px                                     |
| Card border      | Darkens toward `{colors.ink-muted}` or `{colors.primary}` |
| Title text       | Shifts to `{colors.primary}`                              |
| Device image box | Scales to 110% with `overflow: hidden`                    |

All hover transitions use `duration-200 ease-out`.

### Admin Tables

`<AdminTableCard>` is the primary data-display component in Zone 3. Tables
render on `{colors.surface}` panels with `{rounded.admin}` corners. Row
double-clicks open the Zone 4 contextual drawer (`admin-drawer`).

---

## Do's and Don'ts

### Do

- Resolve all visual values through semantic tokens. Use `{colors.ink}`, not
  `#1d1d1f`, in component code and Tailwind utilities.
- Use `{typography.mono}` for all numerical data: prices, stock, countdowns,
  SKUs.
- Apply `active:scale-95` on every interactive button.
- Use `{colors.ink}` / `{colors.ink-muted}` for text over glass surfaces.
- Keep admin radii at or below `{rounded.admin}` (8px).
- Scope admin styles inside `.admin-workspace`. Never let them reach storefront
  routes.

### Don't

- Use legacy `pedie-` prefixed color strings anywhere in the codebase.
- Apply raw hex values in component code — always resolve through tokens.
- Use `.glass` utilities on persistent admin surfaces (panels, headers,
  sidebars).
- Set inner nested border radius equal to or greater than its parent's radius.
- Apply transitions or animations with non-zero duration in the admin workspace.
- Use `primary` or any chromatic color for admin chrome — color is reserved for
  status indicators and destructive-action confirmations only.

---

## See Also

- [architecture.md](architecture.md) — Rendering patterns and Client-Server
  component wrappers.
- [database.md](database.md) — High-performance database views and query
  mapping.
