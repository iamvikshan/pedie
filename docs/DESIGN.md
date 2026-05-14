# Pedie Design System

Design language and visual execution reference for [pedie.tech](https://pedie.tech) — a premium refurbished electronics e-commerce store.

**Core Aesthetic:** Clean, hardware-focused, high-contrast, leveraging extreme whitespace and "Vibrancy" (liquid glass) to feel native and premium.

---

## 1. Spatial Rhythm & Whitespace

Pedie relies on generous whitespace to frame premium hardware. Do not cramp elements.

- **Section Spacing:** Major page sections (Hero, Hot Deals, Categories) must be separated by `py-16` or `py-24`.
- **Card Internal Padding:** Standard cards must use `p-6` or `p-8`. Avoid tight `p-4` padding unless explicitly building a compact mobile list.
- **Component Gap:** Flex and grid layouts containing product cards or categories use `gap-4` or `gap-6` by default.

---

## 2. Corner Radius

Pedie avoids sharp corners to mimic the hardware it sells. Radii must be strictly nested to maintain visual harmony.

- **Outer Containers (Modals, Hero banners, Mega-menu):** `rounded-3xl` (24px)
- **Standard Cards (Product, Category, Sidebar panels):** `rounded-2xl` (16px)
- **Inner Elements (Images inside cards, Form inputs, Standard Buttons):** `rounded-xl` (12px)
- **Pill Elements (Badges, CTA Buttons):** `rounded-full`

**Nesting Rule:** An inner element must always have a smaller border-radius than its parent container to prevent awkward clipping (e.g., a `rounded-xl` image inside a `rounded-2xl` card).

---

## 3. Liquid Glass (Vibrancy)

Pedie uses a custom `@utility glass` to achieve Apple-like vibrancy. This combines high background blur (`24px`) with background saturation (`150%`) and a 1px specular highlight border to give the glass physical thickness.

| Utility Class   | Usage                                                       |
| :-------------- | :---------------------------------------------------------- |
| `.glass`        | Primary glassmorphism surfaces (dropdowns, floating cards). |
| `.glass-depth`  | Top navigation header. Casts a heavy drop shadow.           |
| `.glass-search` | Sunken search inputs. Casts an inset shadow.                |
| `.glass-footer` | Footer wrapper. Casts a subtle green upwards glow.          |

All `.glass`, `.glass-depth`, `.glass-search`, and `.glass-footer` utilities are defined in `globals.css`.

**Accessibility Rule:** Text placed on top of `.glass` components must ALWAYS use `text-pedie-text` to meet WCAG AA contrast minimum (4.5:1 for body text). Never use `text-pedie-text-muted` on glass surfaces.

---

## 4. Color Palette

All colors are strictly mapped to Tailwind `@theme` tokens in `globals.css`.

### Semantic Surfaces

| Token           | Light Mode | Dark Mode | Usage                                      |
| :-------------- | :--------- | :-------- | :----------------------------------------- |
| `pedie-bg`      | `#fafafa`  | `#0f1117` | Base page background.                      |
| `pedie-sunken`  | `#f3f4f6`  | `#1a1d27` | Inset areas, search bar backgrounds.       |
| `pedie-surface` | `#ffffff`  | `#161922` | Elevated solid surfaces (modals, footers). |
| `pedie-card`    | `#ffffff`  | `#1a1d27` | Standard card backgrounds.                 |
| `pedie-border`  | `#e5e7eb`  | `#2a2e3a` | Component borders (cards, inputs, modals). |

### Text & Accents

| Token              | Light Mode | Dark Mode | Usage                                       |
| :----------------- | :--------- | :-------- | :------------------------------------------ |
| `pedie-text`       | `#111827`  | `#e8e8ed` | Primary body text and headings.             |
| `pedie-text-muted` | `#6b7280`  | `#9ca3af` | Secondary text, inactive states.            |
| `pedie-red`        | `#ef4444`  | `#dc2626` | Sale prices and destructive emphasis.       |
| `pedie-green`      | `#22c55e`  | `#4ade80` | Brand color; primary accent for highlights. |
| `pedie-accent`     | `#22c55e`  | `#4ade80` | Alias for `pedie-green` (brand accent).     |

Sale prices and destructive emphasis use the primitive red tokens directly:
`--color-pedie-red` (`#ef4444`) and `--color-pedie-red-dark` (`#dc2626`).
Utilities such as `text-pedie-red` map to these values for sale pricing.

### Badges & Status

_Note: Dark mode status colors are brighter variants in CSS to glow against dark backgrounds._

| Token                    | Meaning | Context              |
| :----------------------- | :------ | :------------------- |
| `pedie-badge-premium`    | Purple  | Premium Condition    |
| `pedie-badge-excellent`  | Green   | Excellent Condition  |
| `pedie-badge-good`       | Blue    | Good Condition       |
| `pedie-badge-acceptable` | Amber   | Acceptable Condition |
| `pedie-error`            | Red     | Errors               |

---

## 5. Typography

- **Font:** Inter (`--font-sans: var(--font-inter)`)
- **Headings:** Must use `font-bold` or `font-semibold`. Tiers range from `text-xl` to `text-5xl`.
- **Body:** `text-sm` or `text-base` using `text-pedie-text`.
- **Numerals:** Prices, timers, and SKU numbers must use `font-mono` for tabular alignment.

---

## 6. Component Architecture

### Product Card

- **Visuals:** `bg-pedie-card`, `rounded-2xl`, with a subtle `border border-pedie-border`.
- **Images:** Must use `object-contain` and `aspect-[3/4]` (portrait) to prevent cropping device edges.
- **Pricing Area:** Fixed `min-h-[60px]` to ensure all cards in a grid align horizontally, regardless of sale status.
- **Sale State:** Original price receives `line-through text-pedie-text-muted`. Sale price uses `text-pedie-red`.

### Navigation & Mega-Menu

- **Header:** Sticky, uses `glass-depth` utility.
- **Dropdowns:** The Mega-Menu is full-width (`pedie-container` constrained) and utilizes `.glass` with a `grid-cols-2 md:grid-cols-4` layout.
- **Breadcrumbs:** Wrapped in `<nav aria-label='Breadcrumb'>`. Root segment is always `Shop >`.

### Skeletons

- **Parity:** Skeletons must visually match the exact grid, aspect ratios, and radii of the elements they replace.
- **Pulsing:** Apply `animate-pulse` to the _root container_ of the individual card, never to the section wrapper.
- **Coloring:** Use `bg-pedie-card` and `border-pedie-border` for the skeleton structure.

---

## 7. Responsive Container

The `.pedie-container` utility strictly enforces maximum widths and padding to ensure the UI doesn't stretch infinitely on ultrawide monitors. Defined as a custom Tailwind utility in [`globals.css`]().

- **Mobile:** 20px outer padding.
- **Tablet (sm):** 32px outer padding.
- **Desktop (lg):** `max-width: 1024px`, centered.
- **Ultrawide (xl):** `max-width: 1280px`, centered.
- _Exception:_ Hero banners may break out to be full-bleed.
