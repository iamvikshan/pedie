# Pedie 2.0 Design System and Aesthetics

TL;DR: **Our visual interface is governed by a strict viewport separation: a
premium consumer-facing storefront using liquid glass and generous curves, and a
high-density, flat monochrome admin workspace sandboxed via CSS scope
isolation.**

## Design System Tokens

All custom visual styles and variables are resolved semantically using `@theme`
and `@utility` directives inside `src/app/globals.css`. Legacy `pedie-` prefixed
color strings are forbidden.

### Color Tokens

- `primary`: `#22c55e` (Storefront green)
- `background` / `surface-sunken`: `#f5f5f7`
- `surface`: `#ffffff`
- `surface-variant`: `#e8e8ed`
- `border`: `#e2e8f0`
- `ink`: `#1d1d1f`
- `ink-muted`: `#86868b`
- `error`: `#ef4444` | `success`: `#16a34a` | `warning`: `#f59e0b` | `info`:
  `#3b82f6`
- **Condition Badges**:
  - `new`: `#0d9488`
  - `premium`: `#7c3aed`
  - `excellent`: `#22c55e`
  - `good`: `#0284c7`
  - `acceptable`: `#d97706`
  - `for-parts`: `#64748b`

### Typography Hierarchy

- **Display & Headings**: Plus Jakarta Sans (`var(--font-heading)`). Restricted
  to bold/extra-bold labels from `text-2xl` to `text-5xl`.
- **Body & Controls**: Inter (`var(--font-sans)`). Standardized for
  descriptions, titles, and menus at `text-sm` and `text-base` using `text-ink`
  or `text-ink-muted`.
- **Numerical Tabular Alignment**: MONOSPACE styling (`font-mono`) must be used
  for price tags, stock quantities, countdown clocks, and SKUs.

### Squircle Shape Language

- **Major Sections & Bento Hero Containers**: `rounded-4xl` (40px)
- **Product Cards, Modals, & Drawers**: `rounded-3xl` (24px)
- **Card Images & Input Form Elements**: `rounded-2xl` (16px)
- **Interactive Badges & CTA Pills**: `rounded-full`

#### Radius Nesting Rule

To prevent awkward overlap gaps, inner nested children must use a smaller radius
than their parent:
$$\text{Radius}_{\text{inner}} \le \text{Radius}_{\text{parent}} - \text{Padding}$$

---

## Liquid Glass Specification

We employ translucency to generate depth and high-end retail vibrancy. All
glassmorphic elements are built using semantic utilities:

| Class            | Backdrop Blur | Backdrop Saturation | Highlight Border         | Shadows / Glows                    |
| :--------------- | :------------ | :------------------ | :----------------------- | :--------------------------------- |
| `.glass`         | `24px`        | `150%`              | `1px` specular highlight | Standard drop shadow               |
| `.glass-depth`   | `24px`        | `150%`              | `1px` specular highlight | Heavy dropdown shadow (Nav header) |
| `.glass-search`  | `12px`        | `100%`              | `1px` highlight border   | Inset shadow (Sunken inputs)       |
| `.glass-footer`  | `16px`        | `100%`              | `1px` specular highlight | Green upward ambient glow          |
| `.glass-inverse` | `24px`        | `120%`              | `1px` highlight border   | Dark translucent overlay           |

Text overlaid on `.glass` panels must use high-contrast theme-adaptive
`text-ink` colors.

---

## Button State and Card Physics

### The Stateful Button

- **Styles**: `primary` (Green), `premium` (Dark Slate), `inverse` (White on
  Dark), `secondary` (Bordered outline), and `ghost`.
- **Physical Feel**: All buttons must execute micro-scale indentation upon
  active clicks (`active:scale-95`).

### Product Card Hover Physics

Product card elements must execute coordinated micro-interactions on hover:

- Card raises slightly along the Y-axis (`hover:-translate-y-1`).
- Container borders darken and titles shift to the primary color.
- Device images nested inside frosted child boxes scale up
  (`group-hover:scale-110`).

---

## Admin Sandboxing

To ensure admin layout styles and variables do not leak into the storefront, all
administrative routes are sandboxed within an `.admin-workspace` CSS wrapper
class injected at the top of the admin route group layout.

- **Flat Opaque Panels**: Rendered on solid, opaque panels (`bg-surface`) to
  guarantee high-density data readability. Backdrop blur and `.glass` highlights
  are reserved strictly for temporary modals, menus, and drawer sheets.
- **Sharp Contours**: Radii are constrained to a strict `8px` limit across all
  blocks, borders, and controls.
- **Zero Transition Delays**: Transitions are set to `0ms` to guarantee
  instantaneous UI navigation and rendering.
- **The 4-Zone Workspace Shell**:
  1. _Zone 1: Sidebar:_ CSS-based collapsible navigation panel (snapping from
     240px expanded to a 56px icon-only state).
  2. _Zone 2: Global Top Header:_ A brutally clean, fixed-height (h-14)
     horizontal bar housing `Cmd+K` global search and action triggers.
  3. _Zone 3: Main Workspace Stage:_ The primary `overflow-y-auto` viewport
     containing contextual `<Breadcrumbs>` and tabular `<AdminTableCard>`
     content.
  4. _Zone 4: Right-Side Contextual Drawer:_ A slide-out detail review and quick
     editing panel (~35% width) triggered on table row double-clicks.

## See also

- [architecture.md](architecture.md) - Rendering patterns and Client-Server
  wrappers.
- [database.md](database.md) - High-performance database views and query
  mapping.
