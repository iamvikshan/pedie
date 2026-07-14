---
name: database
description: >
  Safe editing patterns for Pedie Supabase SQL artifacts, especially
  supabase/seed.sql. Use when applying schema migrations, backfilling enum
  columns, dumping local DB state, or recovering seed data after failed in-place
  transforms.
---

# Pedie SQL Seed Safety

## Scope

This skill governs large-text SQL edits in the Pedie repo, with emphasis on
`supabase/seed.sql` and migration-era data dumps.

## Rules

1. BACKUP THE EXISTING SEED.
2. **Never broad-transform the whole seed file.** A global regex/search-replace
   across `supabase/seed.sql` will hit unrelated tables such as `brands`,
   `categories`, `products`, `product_variants`, `discounts`, etc. Always locate
   the exact `INSERT INTO "public"."offers" ... VALUES` block first and edit
   only that line range.

3. **One edit, then verify.** After any seed or migration change:
   - run `bun db:reset`
   - rerun targeted tests relevant to the changed surface Do not stack
     additional edits before checking the first one.

4. **Recovery order after corruption.** If an in-place transform corrupts
   `supabase/seed.sql` (untracked, so `git checkout` cannot recover it):
   - Prefer a scoped supabase-only restore from the migration backup, which
     recovers `supabase/seed.sql` and `supabase/.temp` without touching any
     other files (Hermes config, hooks, evershop, etc.):
     `bun run scripts/migrate.ts restore --supabase` (alias: `restore -s`). This
     extracts the latest `migration/*.tar.gz` from R2, stages it under
     `/tmp/migration-extract`, and `cp -a`'s only the `supabase/` subtree into
     the workspace — nothing else is clobbered.
   - The full `restore` (no flag) also overwrites `~/.hermes/*` and re-links the
     `pedie-agents` skill; avoid it when only seed data is needed.
   - apply ONE carefully scoped transform if still required

5. **Remote seed pull is deiscouraged unless last resort.** should the above
   recovery fail, use `scripts/supabase.sh pull` / `bun db pull` for
   production-like seed data. If remote pull is unavailable, document the seed
   backfill as pending rather than reconstructing row-level business data from
   memory.

## Pitfalls

- Broad regex replaces on large SQL dumps.
- Retrying failed patches with another large script instead of recovering from a
  canonical source.
- Mixing schema cleanup with data backfill without explicit user direction.
- Assuming `seed.sql` is tracked in git; in this repo it is untracked/derived.
