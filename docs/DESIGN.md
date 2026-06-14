---
name: Pedie 2.0
colors:
  primary: '#22c55e'
  background: '#f5f5f7'
  surface: '#ffffff'
  surface-variant: '#e8e8ed'
  surface-sunken: '#f5f5f7'
  border: '#e2e8f0'
  ink: '#1d1d1f'
  ink-muted: '#86868b'
  error: '#ef4444'
  success: '#16a34a'
  warning: '#f59e0b'
  info: '#3b82f6'
  badge-new: '#0d9488'
  badge-premium: '#7c3aed'
  badge-excellent: '#22c55e'
  badge-good: '#0284c7'
  badge-acceptable: '#d97706'
  badge-for-parts: '#64748b'
typography:
  heading: 'Plus Jakarta Sans'
  body-md: 'Inter'
rounded:
  xl: '12px'
  2xl: '16px'
  3xl: '24px'
  4xl: '40px' # For massive layout blocks (Newsletter, Hero)  full: '9999px'
spacing:
  component-gap: '16px'
  component-gap-lg: '24px'
  section-gap: '40px' # Tighter e-commerce flow (gap-10)
  section-gap-lg: '64px' # Tighter e-commerce flow (gap-16)
---

# Pedie 2.0 Design System

> [!WARNING]
> All legacy `pedie-` prefixed color classes (e.g., `pedie-primary`, `pedie-muted`, `pedie-dark`) are deprecated, forbidden, and must not be used. Use semantic tokens (e.g., `primary`, `ink-muted`, `surface`, `ink`) to support proper light and dark mode resolution.

Design language and visual execution reference for [pedie.tech](https://pedie.tech) — a premium refurbished electronics e-commerce store.

**Core Aesthetic:** High-end retail. Clean, hardware-focused, high-contrast, leveraging the "High-End Retail Inversion" (dark slate anchors) and "Vibrancy" (liquid glass) to feel native and premium.

## 1. Spatial Rhythm & The Funnel

Pedie 2.0 uses tightened vertical spacing to create an unbroken e-commerce pull, combined with "Pattern Interrupts" to prevent banner blindness.

- **Global Section Spacing:** Major page sections are stacked using `gap-10 md:gap-16` to ensure the next carousel is always peeking above the fold.
- **Pattern Interrupts:** Never show more than 2 or 3 standard carousels in a row. Break them up with massive, asymmetrical, text-heavy blocks (e.g., The Pedie Promise Bento Box, The Newsletter Visual Stopper).
- **Component Gap:** Flex and grid layouts containing product cards or categories use `gap-4` or `gap-6`.

## 2. Corner Radius (The "Squircle")

Pedie avoids sharp corners to mimic the hardware it sells. Radii are pushed higher than standard web layouts to feel like a native mobile app.

- **Massive Layout Blocks (Newsletter, Hero):** `rounded-4xl` (40px)
- **Inner Elements (Images inside cards, Form inputs):** `rounded-2xl` (16px)
- **Pill Elements (Badges, CTA Buttons):** `rounded-full`

**Nesting Rule:** An inner element must always have a smaller border-radius than its parent container to prevent awkward clipping.

## 3. Liquid Glass (Vibrancy)

Pedie uses a custom `@utility glass` to achieve Apple-like vibrancy. This combines high background blur (`24px`) with background saturation (`150%`) and a 1px specular highlight border.

| Utility Class    | Usage                                                       |
| :--------------- | :---------------------------------------------------------- |
| `.glass`         | Primary glassmorphism surfaces (dropdowns, floating cards). |
| `.glass-depth`   | Top navigation header. Casts a heavy drop shadow.           |
| `.glass-search`  | Sunken search inputs. Casts an inset shadow.                |
| `.glass-footer`  | Footer wrapper. Casts a subtle green upwards glow.          |
| `.glass-inverse` | Dark translucent theme-agnostic overlay surface.            |

**Accessibility Rule:** Text placed on top of `.glass` components must ALWAYS use `text-ink` (or adaptive theme variables) to meet WCAG AA contrast minimum. Floating overlays or docks using `.glass-inverse` (with hardcoded white text) must ONLY be rendered on top of explicitly dark parent backdrops (e.g. hero banners). For general storefront viewport overlays, the theme-adaptive `.glass` (default variant) must be used to ensure readability. Floating docks in the admin UI are strictly opaque, use solid backgrounds, and are exempt from storefront `.glass` rules.

## 4. Typography

Pedie 2.0 uses a dual-font architecture for premium contrast.

- **Headings (Display):** Plus Jakarta Sans (`var(--font-heading)`). Used for `font-extrabold` and `font-bold` marketing copy (`text-3xl` to `text-5xl`).
- **Body:** Inter (`var(--font-sans)`). Highly readable at `text-sm` and `text-base` using `text-ink`.
- **Numerals:** Prices, timers, and SKU numbers must use `font-mono` for tabular alignment.

## 5. UI Primitives & Component Architecture

### The Stateful Button

Buttons are polymorphic state machines (`<Button href="..." status="loading">`).

- **Variants:** `primary` (Green), `premium` (Dark Slate), `inverse` (White on Dark), `secondary` (Chunky Border), `ghost`.
- **Physics:** All buttons feature a physical press state (`active:scale-95`) and seamless `AnimatePresence` morphing for loading/success states.

### Product & Category Cards

- **Visuals:** `bg-surface`, `rounded-3xl`, with `border border-border/50`.
- **Image Floating:** Images must use `object-contain p-4` (or similar padding). Instead of filling the card, the transparent device PNG floats _inside_ a frosted inner box (`bg-surface-variant/30`).
- **Hover Physics:** Cards lift (`hover:-translate-y-1`), borders darken, text turns primary, and the floating image zooms (`group-hover:scale-110`).

### The Global Cart Drawer

Pedie does not use a standalone `/cart` page. The cart is a global `<CartDrawer />` injected at the layout level that slides in from the right, preventing users from losing their place in the shopping funnel.

## 6. Responsive Container

The `.pedie-container` utility strictly enforces maximum widths and padding. Defined as a custom Tailwind utility in `globals.css`.

- **Mobile:** 20px outer padding (px-5).
- **Tablet (md):** 32px outer padding (px-8).
- **Desktop (lg):** `max-width: 1024px`, centered.
- **Ultrawide (xl):** `max-width: 1280px`, centered.

## 7. The Admin Sandbox Boundary

A strict aesthetic and behavioral boundary separates the Consumer Storefront and the Admin Workspace.

### 7.1 Consumer Storefront Standard

The customer-facing application is a premium retail experience built to engage and guide users through the shopping funnel.

- **Aesthetics:** Uses "Squircle" curvature language (24px to 40px container corner radii), responsive padding, shadow-depth grids, and custom hover physics.
- **Liquid Glass:** Extensive use of `.glass` (high background blur, specular borders, background saturation, and translucency effects) to project high-end vibrancy.
- **Fluid Motion:** Leverages active page transitions, micro-interactions, scale shifts, and loading animations via motion wrappers.

### 7.2 Admin Workspace Standard

The administrative interface, encapsulated within the `.admin-workspace` CSS container, is a low-latency, high-density dashboard built purely for data triage, catalog curation, and rapid back-office workflows. Storefront styles must never bleed into the admin space.

- **High-Density & Sharp Radii:** Corner radii are collapsed down to a crisp 8px across all panels, tables, fields, and interactions to maximize horizontal and vertical information density.
- **Headless Primitives:** Relies on high-density headless primitives (such as `@tanstack/react-table`, shadcn/ui base controls, and `Glide Data Grid` drawn to canvas) to present and filter hundreds of records efficiently.
- **Opaque Surfaces (No Translucency):** Transparency effects and backdrop blurs are forbidden. All panels, cards, and dropdowns use solid, opaque backgrounds (`bg-surface` or solid border lines) to reduce layout composition passes.
- **Instantaneous Snapping (0ms Transitions):** All transitional animations and kinetic scales are completely disabled. Elements snap into position, collapse, or expand with 0ms transition duration to prevent frame dropping.
