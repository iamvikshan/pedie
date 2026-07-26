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

**Locked:** Base UI (`@base-ui-components/react`) is the **single** headless
primitive system. shadcn made it the default for new projects in 2026; it is
v1-stable and ships as one package. We never run two headless libraries in
parallel — the lone `@radix-ui/react-separator` dep is retired as part of this
migration.

**Boy-scout rule:** we do not big-bang this. Each time `/elpida` needs a
primitive, that primitive gets built properly and its legacy counterpart gets
banned in the same pass.

---

## What the bootstrap landed

- `@base-ui-components/react@1.0.0-rc.0` (the v1 `latest` line) +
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
| `inputs/field.tsx`, `inputs/form-field.tsx`                                                                                                                                     | ~10        | `Field`             | shadcn Field/FieldLabel/FieldError — needed by the first real admin form (Units intake).                          |
| `inputs/checkbox.tsx`                                                                                                                                                           | few        | `Checkbox`          | Bulk-select in data grids.                                                                                        |
| `inputs/radio.tsx`                                                                                                                                                              | few        | `RadioGroup`        |                                                                                                                   |
| `inputs/textarea.tsx`                                                                                                                                                           | few        | (styled element)    | No headless part needed.                                                                                          |
| `inputs/search-field.tsx`                                                                                                                                                       | 2          | (composition)       | Storefront search bar + admin grid search; keep the shell pattern.                                                |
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
