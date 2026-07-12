# Bun Only

## Rule

Bun is the exclusive runtime and package manager for this project.

## Enforcement

- ALWAYS invoke `bun` or `bunx`.
- NEVER invoke `npm`, `npx`, `yarn`, or `pnpm`.
- Format: `bun run f` (runs oxfmt)
- Test: `bun test` (happy-dom + React Testing Library)
- Build: `bun run build` (next build)
- Types: `bun db types` (supabase type generation)
