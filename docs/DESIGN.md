---
name: Pedie 2.0
colors:
  primary: "#22c55e"
  background: "#f5f5f7"
  surface: "#ffffff"
  surface-variant: "#e8e8ed"
  surface-sunken: "#f5f5f7"
  border: "#e2e8f0"
  ink: "#1d1d1f"
  ink-muted: "#86868b"
  error: "#ef4444"
  success: "#16a34a"
  warning: "#f59e0b"
  info: "#3b82f6"
  badge-new: "#0d9488"
  badge-premium: "#7c3aed"
  badge-excellent: "#22c55e"
  badge-good: "#0284c7"
  badge-acceptable: "#d97706"
  badge-for-parts: "#64748b"
typography:
  heading: "Plus Jakarta Sans"
  body-md: "Inter"
rounded:
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  4xl: "40px"
  full: "9999px"
spacing:
  component-gap: "16px"
  component-gap-lg: "24px"
  section-gap: "40px"
  section-gap-lg: "64px"
---

# Pedie 2.0 Design System Specification

This specification governs the visual execution, spacing tokens, and structural
layout rules for `pedie.tech` storefront and administrative workspaces.

All custom visual styles and variables are resolved semantically using `@theme`
and `@utility` directives inside `src/app/globals.css`. Legacy `pedie-` prefixed
color strings are forbidden.

---

## 1. Spatial Rhythm & Layout Gaps

We enforce highly structured vertical spacing to maintain continuous shopper
interaction while preventing visual blindness through layout interrupts.

- **Vertical Section Spacing**: Core landing and shop page segments are stacked
  using `gap-10 md:gap-16` to ensure subsequent carousels or cards peek above
  the fold.
- **Pattern Interrupts**: Maximize shopper attention by inserting asymmetrical
  layout blocks (e.g. multi-column Bento grids, marketing promise cards) after
  every two to three consecutive standard horizontal item carousels.
- **Component Layouts**: Grids or flex containers housing product or category
  cards must use standard `gap-4` or `gap-6` tokens.

---

## 2. Radii & Shape Language (The Squircle)

Layout blocks mimic premium consumer device hardware using generous, soft
squircles instead of sharp borders.

- **Major Sections & Bento Hero Containers**: `rounded-4xl` (40px)
- **Product Cards, Modals, & Drawers**: `rounded-3xl` (24px)
- **Card Images & Input Form Elements**: `rounded-2xl` (16px)
- **Interactive Badges & CTA Pills**: `rounded-full`

### Radius Nesting Rule

To prevent awkward pixel gaps and overlap, inner nested children must always use
a smaller border radius than their parent container:
$$\text{Radius}_{\text{inner}} \le \text{Radius}_{\text{parent}} - \text{Padding}$$

---

## 3. Liquid Glass Specification

We employ translucency to generate depth and high-end retail vibrancy. All
glassmorphic elements are built using semantic utilities:

| Class            | Backdrop Blur | Backdrop Saturation | Highlight Border         | Shadows / Glows                           |
| :--------------- | :------------ | :------------------ | :----------------------- | :---------------------------------------- |
| `.glass`         | `24px`        | `150%`              | `1px` specular highlight | Standard drop shadow                      |
| `.glass-depth`   | `24px`        | `150%`              | `1px` specular highlight | Heavy dropdown shadow (Navigation header) |
| `.glass-search`  | `12px`        | `100%`              | `1px` highlight border   | Inset shadow (Sunken inputs)              |
| `.glass-footer`  | `16px`        | `100%`              | `1px` specular highlight | Green upward ambient glow                 |
| `.glass-inverse` | `24px`        | `120%`              | `1px` highlight border   | Dark translucent overlay                  |

### Accessibility Constraint

Text overlaid on `.glass` panels must use high-contrast theme-adaptive
`text-ink` colors. The hardcoded dark translucent panel `.glass-inverse` is
reserved exclusively for placement over dark parent backdrops (such as device
hero banners).

---

## 4. Typography

We enforce a strict dual-font layout hierarchy:

- **Display & Headings**: Plus Jakarta Sans (`var(--font-heading)`). Restricted
  to bold or extra-bold marketing and section labels (`text-2xl` to `text-5xl`).
- **Body & Controls**: Inter (`var(--font-sans)`). Standardized for product
  titles, descriptive body blocks, and menus at `text-sm` and `text-base` using
  `text-ink` or `text-ink-muted`.
- **Numerical Alignments**: Price tags, stock numbers, countdown clocks, and
  SKUs must use monospace styling (`font-mono`) to guarantee proper tabular
  digit alignment.

---

## 5. UI Primitives & Card Mechanics

### The Stateful Button

Interactions utilize a polymorphic component supporting physical state scaling:

- **Visual Styles**: `primary` (Green), `premium` (Dark Slate), `inverse` (White
  on Dark), `secondary` (Bordered outline), and `ghost`.
- **Physical Feel**: All buttons must execute micro-scale indentation upon
  active clicks (`active:scale-95`).

### Product Card Hover Physics

Product card elements must execute coordinated micro-interactions on hover:

- Card raises slightly along the Y-axis (`hover:-translate-y-1`).
- Container borders darken and titles shift to the primary color.
- Device images nested inside frosted child boxes scale up
  (`group-hover:scale-110`).

---

## 6. Layout Container Widths

The `.pedie-container` utility standardizes viewport constraints across the
application:

- **Mobile Viewports**: 20px padding (`px-5`).
- **Tablet Viewports (md)**: 32px padding (`px-8`).
- **Desktop Viewports (lg)**: Centered container capped at `1024px` max-width.
- **Ultrawide Viewports (xl)**: Centered container capped at `1280px` max-width.

---

## 7. Viewport Standard Boundaries

We enforce distinct design boundaries between consumer-facing pages and
professional back-office grids:

### Consumer Storefront

Optimized for emotional purchase decisions. Prioritizes Liquid Glass specular
overlays, micro-animations, active physics, and soft card depth.

### Admin Workspace

Optimized for speed and rapid data density. Standard layouts, tables, and lists
are rendered on solid, opaque panels (`bg-surface`) to guarantee high-density
data readability. Backdrop blur and `.glass` highlights are reserved strictly
for temporary modals, menus, and drawer sheets.
