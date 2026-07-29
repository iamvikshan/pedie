---
type: Reference
title: shadcn Base UI Migration Plan
description: >
  Working plan for retiring Pedie's legacy UI primitives in favour of themed
  shadcn Base UI components. Records what the bootstrap PR landed, the
  per-primitive migration recipe, the remaining primitive inventory with
  call-site counts, the API deltas that bite during a swap, and the definition
  of done.
tags: [ui, shadcn, base-ui, primitives, migration, elpida, design-system]
---

# shadcn Base UI Migration Plan

**Locked:** Base UI (`@base-ui/react`) is the **single** headless primitive
system. shadcn made it the default for new projects in 2026; it is v1-stable and
ships as one package. We never run two headless libraries in parallel — the lone
`@radix-ui/react-separator` dep is retired as part of this migration.

**Boy-scout rule:** we do not big-bang this. Each time `/elpida` needs a
primitive, that primitive gets built properly and its legacy counterpart gets
banned in the same pass.

---

## Amendments

- [2026-07-27] Mass migration of `inputs/` primitive set to `shadcn/base-ui`
  counterparts. Legacy files `checkbox.tsx`, `field.tsx`, `form-field.tsx`,
  `radio.tsx`, `search-field.tsx`, `textarea.tsx` have been removed and replaced
  by new canonical components in `src/components/ui/`.
- [2026-07-29] **Full storefront migration plan locked** (this doc's §Full
  migration plan below). Supersedes the boy-scout-only mode: the migration is
  now executed as a phased, component-by-component sweep with the
  ban-first-lint-hunt tactic, per-phase commits, and Playwright visual review.

## Deferments

---

## Full migration plan (locked 2026-07-29)

**Goal:** the branch ends with pedie fully migrated from legacy non-shadcn
components + tokens to themed shadcn Base UI (Maia style), the `.elpida` bridge
assimilated into one token set, the legacy palette deleted, and zero `banned-*`
importers remaining.

### Directives

1. **Single headless system:** `@base-ui/react` v1, via shadcn CLI templates
   (`base-maia` style). Never two headless libs.
2. **Icons:** `react-icons/tb` only — the Tabler glyph set via react-icons,
   **not** the `@tabler/icons-react` SDK, never lucide. Icons are first-class
   children with `data-icon` placement (`<TbX data-icon="inline-start" />`);
   `[&_svg]`/`[data-icon]` CSS handles sizing. No sizing classes on icons.
3. **Tokens locked:** DESIGN.md + `globals.css` are the token contract. The
   preset's reference tokens are **not** adopted — shadcn semantic names
   (`primary`/`secondary`/`muted`/`accent`/`destructive`/`border`/`ring`) are
   themed to the Pedie palette via `globals.css`.
4. **Primitives are authoritative:** route components consume primitives as the
   primitives want to be consumed (variants/props/`asChild`/`data-slot`). No
   component restyles a primitive's internals; missing capability extends the
   primitive with a new variant/prop. No inline primitives (AGENTS.md).
5. **Glass is banned:** the `glass`/`glass-search`/`glass-depth` utilities,
   `GlassDock`, `GlassDrawer`, `Overlay`, and `glass-popout` all die.
   Replacements: `Sheet` (drawers), `Dialog` (popouts), `Popover` (dock menus).
   Where translucency is genuinely wanted it is applied at the composition level
   (`bg-popover/95 backdrop-blur`), never as a reusable glass system.
6. **CTA labels:** terse imperative action words where applicable — "Save", not
   "Save to orders" (DESIGN.md).
7. **CLI:** `bunx --bun shadcn@latest`. Bootstrap preset:
   `init --preset b2C6hQsJm --template next --pointer` (`--pointer` = pointer
   cursor on interactive primitives). `components.json` `tailwind.css` points at
   `src/app/shadcn-sinkhole.css` — an **unimported** sinkhole — so generated
   theme CSS lands there and `globals.css` is never clobbered. Verify `git diff`
   on `globals.css` is empty after every CLI run.
8. **Ban-first lint-hunt tactic:** each legacy primitive is renamed
   `banned-<name>.tsx` and every call-site rewritten to the `banned-*` path
   _first_; the lit import surface then guides the hunt. A `banned-*` import is
   never added to new code — only ever deleted.
9. **Component-by-component:** one primitive at a time, fully landed (template
   swap + call-sites + tests + gate) before the next. No big-bang.
10. **Visual review loop:** Playwright screenshots (1440×900, light + dark) per
    key URL, held in `/tmp` (context only — never committed). The user
    greenlights commits from the visuals.
11. **Commits:** per phase, per `.agents/skills/commit/SKILL.md` — lowercase
    `prefix: subject`, no emojis, never `--no-verify`, grouped by domain.
12. **Non-primitive relocation:** `ui/` holds canonical primitives only.
    Brand/asset components (`logo`, `brand-logos`) move to the shared
    `(store)/_components/`.

### Imposter map (current `ui/*` → canonical target)

Replace-in-place with the CLI template (existing files verified against the real
template — "compliant" files are not assumed compliant):

| Current file      | Canonical target                                                                               | Call sites |
| ----------------- | ---------------------------------------------------------------------------------------------- | ---------- |
| `separator.tsx`   | `separator` on `@base-ui/react` — **first** (retires the last `@radix-ui/react-separator` dep) | 4          |
| `button.tsx`      | `button` (keep `buttonVariants` for link anchors)                                              | 60         |
| `badge.tsx`       | `badge` + Pedie lifecycle variants (`success`/`warning`/`info`) as cva extension               | 8          |
| `card.tsx`        | `card` full family (Header/Title/Description/Content/Footer/Action)                            | 2          |
| `input.tsx`       | `input`                                                                                        | 10         |
| `textarea.tsx`    | `textarea`                                                                                     | 1          |
| `checkbox.tsx`    | `checkbox`                                                                                     | 1          |
| `radio-group.tsx` | `radio-group`                                                                                  | 2          |
| `select.tsx`      | `select` composition (onValueChange emits `string \| null`)                                    | 3          |
| `label.tsx`       | `label`                                                                                        | 1          |
| `field.tsx`       | `field` (`data-invalid` + `aria-invalid`)                                                      | 1          |
| `input-group.tsx` | `input-group` (InputGroupInput/Textarea/Addon)                                                 | 1          |
| `alert.tsx`       | `alert` (markup-only)                                                                          | 9          |
| `table.tsx`       | `table` family                                                                                 | 2          |

Add (new canonical primitives) and what they replace:

| New primitive                     | Replaces                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| `sheet.tsx`                       | `glass-drawer.tsx` (bag-drawer, mobile-drawer) + `overlay.tsx`                         |
| `dialog.tsx`                      | `glass-popout` + modal usages                                                          |
| `popover.tsx`                     | `glass-dock` menus + `user-anchor`                                                     |
| `tabs.tsx`                        | `slider.tsx` — **misnamed, it is a tab control** (tech-essentials-tabs, auth-portal)   |
| `toggle.tsx` / `toggle-group.tsx` | `theme-toggle.tsx` + 2–7-choice option sets                                            |
| `empty.tsx`                       | `empty-state.tsx` (catalog-grid)                                                       |
| `skeleton.tsx`                    | scattered `animate-pulse` placeholders                                                 |
| `spinner.tsx`                     | button loading (Button has no `isPending`; compose Spinner + `data-icon` + `disabled`) |
| `avatar.tsx`                      | `identicon.tsx` (with `AvatarFallback`)                                                |

Delete / re-home (app compositions, not primitives):

- `card-shell.tsx` (5) → routes compose `card.tsx` directly.
- `list-tile.tsx` (2) → `card`/`item` composition.
- `step-indicator.tsx` (3) → thin domain wrapper on Badge+Separator (or a
  registry stepper if confirmed).
- `brand-logos.tsx` (6), `logo.tsx` (5) → brand-locked assets, move to
  `(store)/_components/`.
- `theme-toggle.tsx` (3) → rebuilt as a `toggle` composition.
- `user-anchor.tsx` (1) → account composition: popover + avatar + toggle.
- `overlay.tsx`, `glass-dock.tsx`, `glass-drawer.tsx` → **deleted outright**;
  Sheet/Dialog ship their own overlay and stacking.

### globals.css assimilation (bridge collapse)

- Fold the `.elpida` light/dark overrides into the `@theme` root / `.dark`
  blocks (mostly duplicated unified values; deltas: background, status fills,
  border).
- Delete legacy palette sections 1–2 (`green-base`, `ink`, `surface*`, `glass*`,
  `badge-*` ramp, `radius-3xl/4xl`; `brand-mpesa`/`brand-paypal*` survive only
  if `brand-logos` still needs them as tokens).
- Delete the three `glass` @utilities; keep `focus-ring`.
- End-state: one unified token set in `@theme` + `.dark`, no scopes, no legacy
  names. This is the visible storefront rebrand moment.

### Route migration order (after primitives land)

`(auth)` (7) → `(checkout)` (24) → `_account` (22) → `(store)` (105) →
`(elpida)` verification pass (should be near-noop).

### Metadata assets (scoped 2026-07-29)

- `src/app/icon.tsx` — uses `LogoIcon` (correct Pedie mark) but stale wrapper
  green `#10b981` → brand `#2ed13e`; fix in Phase 3 token sweep.
- `src/app/opengraph-image.tsx` — hand-rolled SVG **missing the leaf path** the
  real `LogoIcon` has, stale `#22c55e` + zinc gradient → swap to `LogoIcon`,
  brand `#2ed13e`, true-black canvas family per DESIGN.md; badge chips keep
  semantic state colors. ImageResponse inline-style constraint (no Tailwind) is
  documented as the reason these two files hold literal values — the literals
  must mirror DESIGN.md hexes, not the legacy palette.

### Definition of done (full migration)

- No `banned-*` file exists; no importer references one.
- `@radix-ui/react-separator` removed from `package.json`.
- Every `src/components/ui` file is a themed shadcn Base UI primitive; brand
  assets live outside `ui/`.
- `grep` finds zero `ink`/`surface`/`glass`/legacy-hex references in `src/`.
- `.elpida` scope gone from `globals.css`; one unified token set.
- `bun run build` + `bun check` green; after-reel reviewed against baseline.

---

## What the bootstrap landed

- `@base-ui/react@1.0.0-rc.0` (the v1 `latest` line) +
  `class-variance-authority`.
- **New primitives** in `src/components/ui/`, on standard shadcn token names
  themed to our palette:
  - `button.tsx` — `Button` + `buttonVariants`
    (default/secondary/outline/ghost/destructive/link ×
    default/xs/sm/lg/icon/icon-sm), `loading` prop, `[&_svg]` icon sizing.
  - `badge.tsx` — `Badge` + `badgeVariants` (stock variants plus
    `success`/`warning`/`info` for the order lifecycle).
  - `select.tsx` — Base UI Select composed shadcn-style:
    `Select`/`SelectTrigger`/`SelectValue`/`SelectContent`/`SelectItem`/
    `SelectLabel`/`SelectSeparator` (Portal + Positioner are bundled inside
    `SelectContent`).
- **Banned:** `button.tsx` → `banned-button.tsx`, `badge.tsx` →
  `banned-badge.tsx`, `inputs/dropdown.tsx` → `inputs/banned-dropdown.tsx`; all
  53 consumer files rewritten to the `banned-*` path. The storefront is
  behaviourally untouched — every legacy usage is simply, loudly named.
- **`/elpida` migrated to the new primitives** as the reference implementation
  (status badge, status form, list + detail links).
- Already canonical from the admin foundation, no legacy twin to ban:
  `card.tsx`, `separator.tsx`, `table.tsx`.

---

## The per-primitive recipe

Repeat this loop for each primitive, one focused commit each:

1. **Build the new primitive** in `src/components/ui/<name>.tsx` from the shadcn
   Base UI docs (`ui.shadcn.com/docs/components/base/<name>`). Standard token
   names only (`primary`, `secondary`, `muted`, `accent`, `destructive`,
   `border`, `ring`, …) — **never** the legacy `ink`/`surface` names, never raw
   hex. Compose classes through `cn`, variants through `cva`, and add
   `data-slot="<name>"`.
2. **Rename the legacy file**
   `git mv src/components/ui/<name>.tsx src/components/ui/banned-<name>.tsx`
   (inputs live under `inputs/`).
3. **Rewrite every importer** to the `banned-*` path (script it; see below), so
   the storefront keeps working untouched.
4. **Migrate the `/elpida` call-sites** to the new primitive, adapting to the
   new API (see the deltas below).
5. **Gate:** `bun types` → `bun test` → `bun run f`. Update any test that
   asserts the old rendered contract.
6. **Migrate storefront call-sites opportunistically** — only files you are
   already touching for other reasons. A `banned-*` import is never added to new
   code; it is only ever deleted.

### Scripted import rewrite

```bash
node - <<'JS'
import fs from "node:fs"; import { execSync } from "node:child_process"
const NAME = "dialog"                     // <- the primitive being banned
const files = execSync(`grep -rl 'components/ui/${NAME}"' src --include=*.tsx --include=*.ts || true`)
  .toString().trim().split("\n").filter(Boolean)
for (const f of files) {
  fs.writeFileSync(f, fs.readFileSync(f, "utf8")
    .replaceAll(`/ui/${NAME}"`, `/ui/banned-${NAME}"`))
}
console.log("rewrote", files.length)
JS
grep -rn "components/ui/${NAME}\"" src | grep -v banned || echo CLEAN
```

---

## Remaining inventory

Legacy primitives still to convert, with current call-site counts. Order is
demand-driven (build when `/elpida` needs it), except the separator, which is
scheduled because it carries the last Radix dep.

| Legacy file                                                                                                                                                                     | Call sites | Base UI part        | Notes                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `separator.tsx`                                                                                                                                                                 | admin      | `Separator`         | **Scheduled** — swapping this retires `@radix-ui/react-separator` and completes single-system.                    |
| `alert.tsx`                                                                                                                                                                     | few        | (styled element)    | shadcn Alert is markup-only.                                                                                      |
| `overlay.tsx`, `glass-drawer.tsx`, `glass-dock.tsx`                                                                                                                             | storefront | `Dialog`, `Popover` | Storefront-flavoured; convert during the storefront rebrand, not before.                                          |
| `list-tile.tsx`, `card-shell.tsx`, `empty-state.tsx`, `step-indicator.tsx`, `slider.tsx`, `identicon.tsx`, `logo.tsx`, `brand-logos.tsx`, `theme-toggle.tsx`, `user-anchor.tsx` | storefront | n/a                 | App-level compositions, not headless primitives. Re-home during the rebrand; they are not part of this migration. |

**Not yet needed:** `dropdown-menu` (an action menu — build it when a
row-actions or user menu lands), `Dialog`, `Popover`, `Tooltip`, `Tabs`,
`Combobox` (the command palette). Each arrives via the recipe above.

---

## API deltas that bite

Learned during the bootstrap — expect these when swapping call sites:

- **Links are not buttons.** The legacy `Button` accepted `href` and rendered an
  anchor. The new one is a real `<button>`. For links use
  `buttonVariants({ variant, size })` as the `className` on `next/link`. Do not
  give Base UI's Button an href — it always applies `role="button"`, which
  overrides the anchor semantics.
- **Icons are children, not props.** `leadingIcon={<X/>}` → just put `<X/>`
  before the label; `[&_svg]` handles size and the flex `gap` handles spacing.
- **Loading:** `status="loading"` → `loading={true}`.
- **Select is a composition, not an `options` array.** `<Dropdown options=…>` →
  `<Select><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>…items… </SelectContent></Select>`.
- **Base UI `onValueChange` emits `string | null`** (it supports clearing). With
  react-hook-form, guard the null before calling `field.onChange`.
- **Tokens:** legacy `text-error` → `text-destructive`; `bg-surface` →
  `bg-card`/`bg-background`; `text-ink`/`text-ink-muted` →
  `text-foreground`/`text-muted-foreground`.
- **Tests** that assert rendered chrome will break: the Select trigger exposes
  an `aria-label` rather than the option text. Prefer `getByLabelText` /
  `getByRole` over text matching for controls.

---

## Conventions these primitives enforce (DESIGN.md)

- **Buttons size to their content.** Never `w-full`, never stretched to fill a
  row; alignment (start/center/end) is the parent's job.
- **Terse, imperative labels.** "Save", not "Save to orders".
- **Icons matter** — `react-icons/tb` (Tabler) only; lucide is banned. Placement
  and pairing are deliberate, not decorative.
- **No inline primitives.** A component that needs something a primitive lacks
  extends the primitive with a variant/prop; it never re-styles a raw element.

## Definition of done

- No `banned-*` file has any importer, and the files are deleted.
- `@radix-ui/react-separator` is removed from `package.json`.
- Every `src/components/ui` primitive is either a themed Base UI/shadcn
  component or an app-level composition built from them.
- `AGENTS.md` primitives rule and the `DESIGN.md` button/label/icon conventions
  are the only guidance anyone needs to add a new one.
