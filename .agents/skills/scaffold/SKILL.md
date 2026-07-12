---
name: scaffold
description:
  "Scaffolds React/Next.js UI components adhering to the Route-Level Co-Location
  (N >= 2) Rule and composing schemas from src/schemas/supazod.ts."
metadata:
  version: "1.0.0"
---

# UI Component Scaffolder Skill

Generates UI components enforcing structural alignment, TypeScript safety, and
strict schema validation.

## Command

- `/scaffold <ComponentName>`: Initiates UI component generation.

## Execution Sequence

1. **Path Determination (N >= 2 Rule)**:
   - Ask the user which routes will use this component.
   - If the component is used in **only 1 route**, it must be placed inside that
     route's private routing folders (e.g.
     `src/app/(store)/catalog/_components/<ComponentName>.tsx`).
   - If used in **2 or more distinct route domains**, place it inside the shared
     UI directory (e.g. `src/components/ui/` or `src/components/`).
2. **Data & Schema Integration**:
   - Inspect `src/schemas/supazod.ts` or domain type files (e.g.
     `types/inventory.ts`) to locate the relevant Zod validator.
   - Compose custom schemas using `.pick()`, `.omit()`, or `.extend()` (e.g.,
     `const componentFormSchema = publicListingsRowSchema.pick({ ... })`).
   - Ensure the UI component consumes the derived schemas, preserving the "Fat
     DB, Dumb UI" isolation layer. Do not import raw database typings
     (`Database['public']`) into storefront routes or UI files.
3. **Format & Verify**:
   - Run `bun run f` to write auto-formatting.
   - Run `bun run check` to verify zero TypeScript errors and zero linter
     warnings.
