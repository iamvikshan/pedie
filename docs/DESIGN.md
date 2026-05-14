---
name: Pedie
colors:
  primary: '#22c55e'
  background: '#fafafa'
  surface: '#ffffff'
  surface-variant: '#ffffff'
  surface-sunken: '#f3f4f6'
  border: '#e5e7eb'
  ink: '#111827'
  ink-muted: '#6b7280'
  error: '#dc2626'
  success: '#16a34a'
  warning: '#d97706'
  info: '#2563eb'
  badge-premium: '#a855f7'
  badge-excellent: '{colors.primary}'
  badge-good: '{colors.info}'
  badge-acceptable: '{colors.warning}'
typography:
  body-md:
    fontFamily: 'Inter'
rounded:
  xl: '12px'
  2xl: '16px'
  3xl: '24px'
  full: '9999px'
spacing:
  component-gap: '16px'
  component-gap-lg: '24px'
  card-padding: '24px'
  card-padding-lg: '32px'
  section-py: '64px'
  section-py-lg: '96px'
---

# Pedie Design System

Design language and visual execution reference for [pedie.tech](https://pedie.tech) — a premium refurbished electronics e-commerce store.

**Core Aesthetic:** Clean, hardware-focused, high-contrast, leveraging extreme whitespace and "Vibrancy" (liquid glass) to feel native and premium.

## 1. Spatial Rhythm & Whitespace

Pedie relies on generous whitespace to frame premium hardware. Do not cramp elements.

- **Section Spacing:** Major page sections (Hero, Hot Deals, Categories) must be separated by `py-16` or `py-24`.
- **Card Internal Padding:** Standard cards must use `p-6` or `p-8`. Avoid tight `p-4` padding unless explicitly building a compact mobile list.
- **Component Gap:** Flex and grid layouts containing product cards or categories use `gap-4` or `gap-6` by default.

## 2. Corner Radius

Pedie avoids sharp corners to mimic the hardware it sells. Radii must be strictly nested to maintain visual harmony.

- **Outer Containers (Modals, Hero banners, Mega-menu):** `rounded-3xl` (24px)
- **Standard Cards (Product, Category, Sidebar panels):** `rounded-2xl` (16px)
- **Inner Elements (Images inside cards, Form inputs, Standard Buttons):** `rounded-xl` (12px)
- **Pill Elements (Badges, CTA Buttons):** `rounded-full`

**Nesting Rule:** An inner element must always have a smaller border-radius than its parent container to prevent awkward clipping (e.g., a `rounded-xl` image inside a `rounded-2xl` card).

## 3. Liquid Glass (Vibrancy)

Pedie uses a custom `@utility glass` to achieve Apple-like vibrancy. This combines high background blur (`24px`) with background saturation (`150%`) and a 1px specular highlight border to give the glass physical thickness.

| Utility Class   | Usage                                                       |
| :-------------- | :---------------------------------------------------------- |
| `.glass`        | Primary glassmorphism surfaces (dropdowns, floating cards). |
| `.glass-depth`  | Top navigation header. Casts a heavy drop shadow.           |
| `.glass-search` | Sunken search inputs. Casts an inset shadow.                |
| `.glass-footer` | Footer wrapper. Casts a subtle green upwards glow.          |

**Accessibility Rule:** Text placed on top of `.glass` components must ALWAYS use `text-ink` to meet WCAG AA contrast minimum (4.5:1 for body text). Never use `text-ink-muted` on glass surfaces.

## 4. Color Palette

All colors are strictly mapped to Tailwind `@theme` tokens in `globals.css` using universal semantic naming.

### Semantic Surfaces

| Token             | Light Mode | Dark Mode | Usage                                      |
| :---------------- | :--------- | :-------- | :----------------------------------------- |
| `background`      | `#fafafa`  | `#0f1117` | Base page background.                      |
| `surface-sunken`  | `#f3f4f6`  | `#1a1d27` | Inset areas, search bar backgrounds.       |
| `surface`         | `#ffffff`  | `#161922` | Elevated solid surfaces (modals, footers). |
| `surface-variant` | `#ffffff`  | `#1a1d27` | Standard card backgrounds.                 |
| `border`          | `#e5e7eb`  | `#2a2e3a` | Component borders (cards, inputs, modals). |

### Text & Accents

| Token       | Light Mode | Dark Mode | Usage                                       |
| :---------- | :--------- | :-------- | :------------------------------------------ |
| `ink`       | `#111827`  | `#e8e8ed` | Primary body text and headings.             |
| `ink-muted` | `#6b7280`  | `#9ca3af` | Secondary text, inactive states.            |
| `primary`   | `#22c55e`  | `#4ade80` | Brand color; primary accent for highlights. |
| `error`     | `#dc2626`  | `#f87171` | Errors, sale prices, and destructive modes. |

### Badges & Status

| Token              | Meaning | Context              |
| :----------------- | :------ | :------------------- |
| `badge-premium`    | Purple  | Premium Condition    |
| `badge-excellent`  | Green   | Excellent Condition  |
| `badge-good`       | Blue    | Good Condition       |
| `badge-acceptable` | Amber   | Acceptable Condition |

## 5. Typography

- **Font:** Inter (`--font-sans: var(--font-inter)`)
- **Headings:** Must use `font-bold` or `font-semibold`. Tiers range from `text-xl` to `text-5xl`.
- **Body:** `text-sm` or `text-base` using `text-ink`.
- **Numerals:** Prices, timers, and SKU numbers must use `font-mono` for tabular alignment.

## 6. Component Architecture

### Product Card

- **Visuals:** `bg-surface-variant`, `rounded-2xl`, with a subtle `border border-border`.
- **Images:** Must use `object-contain` and `aspect-[3/4]` (portrait) to prevent cropping device edges.
- **Pricing Area:** Fixed `min-h-[60px]` to ensure all cards in a grid align horizontally.
- **Sale State:** Original price receives `line-through text-ink-muted`. Sale price uses `text-error`.

### Navigation & Mega-Menu

- **Header:** Sticky, uses `glass-depth` utility.
- **Dropdowns:** The Mega-Menu is full-width (`pedie-container` constrained) and utilizes `.glass` with a `grid-cols-2 md:grid-cols-4` layout.
- **Breadcrumbs:** Wrapped in `<nav aria-label='Breadcrumb'>`. Root segment is always `Shop >`.

### Skeletons

- **Parity:** Skeletons must visually match the exact grid, aspect ratios, and radii of the elements they replace.
- **Pulsing:** Apply `animate-pulse` to the _root container_ of the individual card.
- **Coloring:** Use `bg-surface-variant` and `border-border` for the skeleton structure.

## 7. Responsive Container

The `.pedie-container` utility strictly enforces maximum widths and padding. Defined as a custom Tailwind utility in `globals.css`.

- **Mobile:** 20px outer padding.
- **Tablet (sm):** 32px outer padding.
- **Desktop (lg):** `max-width: 1024px`, centered.
- **Ultrawide (xl):** `max-width: 1280px`, centered.
