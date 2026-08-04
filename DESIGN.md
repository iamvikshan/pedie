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

headless-system:
  library: "@base-ui/react (shadcn Base UI, Maia style)"
  status:
    "Locked for all new primitives. Legacy @radix-ui dependencies are scheduled
    for complete removal."
  icons:
    "@tabler/icons-react in our own code. Vendored primitives keep the
    lucide-react chrome they ship with — icons are not first class, and
    rewriting them would forfeit `--overwrite`."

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
# CHANGELOG (frontmatter edits are prepended, newest-first):
# - [2026-07-31] Token contract corrected after the first coss attempt was
#   reverted (see openwiki/architecture/shadcn-migration.md §Corrected plan).
#   Six locked decisions: (1) focus ring is emerald at ~50% ALPHA, not 100% —
#   100% on 22 ring-using primitives is what made every outline shout;
#   (2) dark gains a real stepped ELEVATION RAMP (#000 canvas / #0d0f0e card /
#   #16181a popover / #1e2022 overlay) because popover sitting ~5% off the
#   canvas is why toasts read as transparent; (3) RADII REVERT TO PEDIE'S
#   PREMIUM SCALE — coss's tighter 12px base is NOT adopted; (4) glass is kept
#   but promoted from a utility soup to the PillDock particle; (5) motion splits
#   — CSS transitions own primitive data-state, motion.ts owns content;
#   (6) icons move to @tabler/icons-react. globals.css collapses to ONE token
#   set (three palettes currently coexist and border has four definitions).
# - [2026-07-29] component layer pivoted to coss ui (Cal.com design system on
#   @base-ui/react): primitives are final, radii adopted from coss, CSS to
#   sinkhole only. See §Component Architecture.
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
  ring: ["rgb(37 167 50 / .5)", "rgb(46 209 62 / .5)"] # alpha lives IN the token
  destructive: ["#dc2626", "#ef4444"]
  destructive-foreground: ["#b91c1c", "#fca5a5"]
  warning: ["#f59e0b", "#fbbf24"]
  warning-foreground: ["#b45309", "#fcd34d"]
  info: ["#2563eb", "#60a5fa"]
  info-foreground: ["#1d4ed8", "#93c5fd"]
  success: ["#25a732", "#2ed13e"] # success reuses the brand green
  success-foreground: ["#1c7d25", "#82e38b"]
# `X-foreground` is a READABLE TEXT SHADE of X for use on a TINT of it, not the
# contrast colour for the solid fill — coss hardcodes `text-white` on its solids.
# Light takes the 700 stop, dark the 300.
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
  # [2026-07-31] PEDIE'S PREMIUM SCALE IS THE CONTRACT — superseding the
  # 2026-07-29 note that adopted coss's scale. coss geometry (structure,
  # composition, sheet treatments) is still ours to borrow, but its tighter
  # 12px base reads utilitarian; Pedie's generous radii are load-bearing for
  # the premium feel. Desktop left/right sheets keep coss's inset-with-rounded
  # corners treatment; mobile sheets always bottom-sheet.
  # [2026-07-31] NOW ACTUALLY WIRED. `base` had been dead code: globals.css set
  # `--radius` but nothing derived `--radius-sm/md/lg/xl` from it, so every
  # `rounded-*` utility — ours and coss's — silently resolved to Tailwind's stock
  # 4/6/8/12/16px scale. coss's controls are all `rounded-lg`, i.e. 8px instead of
  # the 16px below, which is a large part of why the migrated UI read generic. The
  # scale is now DERIVED from the single `--radius` knob, so `base` is real and
  # changing it moves every primitive at once.
  base: 16px # controls (inputs, selects, buttons) -> --radius, --radius-lg
  card: 24px # container/card radius -> --radius-2xl (and -3xl, aliased to it)
  section: 40px # section radius -> --radius-4xl
  sheet-inset: 24px # desktop sheet inset corner radius
  pill: 9999px # true pills and badges -> `rounded-full` at the call site
  # `pill` is deliberately NOT a Button/Badge variant. coss ships no `shape`
  # variant, so a true pill is `className="rounded-full"` where it is wanted;
  # tailwind-merge resolves that against the base `rounded-lg`.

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
- **Dark:** `background` **true black `#000000`** (great on OLED), and every
  raised surface steps **up** an explicit ramp so elevation actually reads:
  `card #0d0f0e` → `popover #16181a` → `overlay #1e2022`. The ramp is the
  contract, not a suggestion — a popover only ~5% off the canvas is why toasts
  and dropdowns previously looked transparent, and a 5%-opacity shadow cannot
  rescue it on black. Foreground is near-white `#f7f8f8`, never pure white, to
  soften glare.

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

## Carousels

Every carousel is a scroll-snap track plus at most two controls: **prev/next**
and the **carousel indicator** (small dots, the active one stretched to a dash,
as on a phone home screen). Nothing else is universal.

The controls are placement-agnostic, because placement is what differs:

| Surface            | Controls                                                                                   | Autoplay |
| ------------------ | ------------------------------------------------------------------------------------------ | -------- |
| Home hero          | glass pill (prev/next + indicator + play/pause) plus a prev/next pair floated at the edges | yes      |
| Bag sibling picker | prev/next flanking the card, indicator below — both NON-overlay                            | no       |

Non-overlay in the picker is a requirement, not a preference: an overlaid arrow
sits on top of the card's own content in a container that narrow.

**The PDP sibling picker is NOT a carousel**, and the difference is the job. The
bag's picker confirms a choice already made, so one unit at a time is enough.
The PDP's picker is for comparing, and a carousel that shows one card cannot
compare — it is a vertical stack that opens into an accordion. See
`openwiki/architecture/shadcn-migration.md` §The PDP sibling stack.

The glass pill is the hero's ARRANGEMENT of those controls. It is not a shared
component, and `--color-glass` exists for it — floating chrome that content
reads through. A full-height panel is not glass; it uses the popover elevation.

Swipe is the platform's, via scroll-snap. The active index is READ from scroll
position, so a swipe and a button press can never disagree. Autoplay stops
entirely under `prefers-reduced-motion`.

## Product media

Product photography arrives at arbitrary ratios with the subject on a white
background. A fixed-ratio slot **covers** (zoom to fill) and clips to its own
radius, so the slot IS the photo — there is no plate behind it to letterbox
against. `MediaFrame` is that slot; use it rather than re-solving per surface.

In dark mode a product-on-white photo reads as a bright rectangle. That is
**accepted**. Blending it away (`mix-blend-multiply`) only works over a light
surface, so it cannot solve the dark case, and cutting the subject out is a
pipeline change rather than a UI one.

## Shape & Radius

The radius scale is **adopted from coss ui** (Cal.com design system) — geometry
is theirs, values per the frontmatter `radius:` contract. `radius.base` is the
default across controls — a tighter, denser register appropriate to a data tool.
`pill` (`9999px`) is retained for true pills/badges. The storefront squircle
tiers are **deprecated** and apply only to the un-migrated storefront.

**Sheet treatment (consistent per pattern):** desktop left/right sheets use
coss's **inset-with-rounded-corners** treatment (`@coss/p-sheet-2`,
sheet-with-inset — `radius.sheet-inset`); mobile sheets always open from the
bottom. Granular per-component tuning happens as each component lands.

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

## Component Architecture & Control Ergonomics

> **[2026-07-29] coss pivot.** The component layer is now **coss ui** — the
> official Cal.com design system, built on `@base-ui/react` (our locked headless
> system) and styled with Tailwind. Resolution ladder, in strict priority: ①
> coss **particle** (pre-assembled pattern) → ② coss **primitive** → ③
> `@base-ui/react` styled to match coss → ④ custom (last resort, composed from
> the above). **The coss primitives are final:** their structure, behavior, and
> composition contracts are authoritative — a caller that needs more extends the
> primitive with a variant/prop (cva) or composes; it never overrides a
> primitive's internals inline. coss's own theme CSS is **not** adopted (lands
> in the sinkhole, unimported); their **structure, radii, and geometry are** —
> color values always resolve through this document's tokens. Full plan:
> `openwiki/architecture/shadcn-migration.md` §coss migration plan.

The `/elpida` back office is built as a high-density, keyboard-driven desktop
application using **coss ui primitives on `@base-ui/react`**. All primitives
must adhere to these behavioral and structural rules:

### 1. Button vs. Link Semantics

- **Buttons are actions; Links are navigation.** Never pass an `href` prop to a
  Button primitive, as Base UI forces `role="button"`, which strips native
  anchor behaviors (right-click to open in new tab, SEO crawling).
- For styled navigation, pass button styles to a Next.js link:
  `<Link href="..." className={buttonVariants({ variant: "outline" })}>`.
- **Buttons size to content.** Never apply `w-full` or stretch buttons to fill
  grid cells or flex rows. Alignment is the parent container's responsibility.

### 2. Terse Imperative Labels

Action labels must be short, active, and omit redundant object context. Write
**"Save"**, not _"Save order status"_. Write **"Update"**, not _"Update unit
grade"_. Let the visual panel or table row provide the context.

### 3. Focus Ring Integrity (WCAG AA)

Focus indicators must maintain a **3:1 contrast ratio** against both light and
dark canvases (WCAG 2.1 Success Criterion 1.4.11).

- Focus rings use the brand emerald at **~50% alpha** (coss convention,
  `ring-ring/50`). 100% opacity across 22 ring-using primitives is what made
  every field and button shout; alpha keeps AA contrast without the glare:
  `focus-visible:ring-[3px] focus-visible:ring-ring` (or use the global
  `@utility focus-ring`).
- **Never** apply opacity modifiers like `/50` to focus rings (`ring-ring/50`
  fails AA contrast on pure white and pure black canvases).

### 4. Domain Status Badges (Opacity Tints)

Do not invent arbitrary background tokens (e.g., `success-bg`) for lifecycle
tracking. Build subtle status badges using native Tailwind opacity modifiers
against verified semantic state tokens:

- **Light mode:** `bg-success/15 text-success border-success/30`
- **Dark mode:** `dark:bg-success/20 dark:text-success dark:border-success/30`

### 5. Grid Cell Overflow Protection

Any primitive (Select triggers, Badges, Status labels) rendered inside a dense
tabular grid (TanStack Table) must include `max-w-full` and label text
`truncate`. This guarantees that long dynamic database strings (e.g.,
`"Pending M-Pesa Verification"`) clip cleanly with an ellipsis (`...`) instead
of expanding cell widths and blowing out table layouts.

---

### Do

- Resolve every visual value through a **semantic token** (`--primary`,
  `--card`, `--muted-foreground`), never raw hex.
- Use **`@base-ui/react`** for all new headless primitive behavior.
- Use **`react-icons/tb`** for all visual symbols, sized cleanly via
  `[&_svg]:size-4` rules.
- Keep focus rings at **100% opacity** (`--ring`) to guarantee WCAG AA keyboard
  navigation contrast.
- Use `font-mono` for all numeric, financial, and identifier data (KES, SKUs,
  IMEIs).
- Ensure all table-cell controls include `truncate` and `max-w-full`.

### Don't

- Introduce a second source of color truth, raw hex, or legacy `pedie-` utility
  strings.
- Import `@radix-ui/*`, `lucide-react`, or alternative headless UI libraries.
- Pass `href` to a `<Button>` or use `button` markup for route navigation.
- Use `w-full` on buttons or stretch action controls across layout widths.
- Dilute focus ring visibility with opacity modifiers (`ring-ring/50` is
  forbidden).
- Let the storefront import admin code (`lib/admin`, `components/admin`, or the
  `(elpida)` group).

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
