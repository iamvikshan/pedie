---
type: Reference
title: Database CLI and Migration Consolidation
description:
  The bun db entry point replacing scripts/db/supabase.sh, and the pg_dump-based
  snapshot workflow that consolidates the migration chain into one baseline.
  Records why Supabase's own squash is the wrong tool, exactly what the snapshot
  must carry that a public-schema dump drops, and the MCP-drift repair path.
tags:
  [database, supabase, cli, migrations, squash, snapshot, devex, tooling, seed]
---

# Database CLI and Migration Consolidation

**Status:** designed, not built. Developer experience rather than product, so it
is off the critical path — but the snapshot workflow below is what currently
costs real time at every milestone, and the MCP drift it repairs is what breaks
`db push` on merge.

## Why

`scripts/db/supabase.sh` grew from a keystroke saver into a 206-line monolith:
env parsing with `grep`/`cut`, link-state logic, Docker cache pruning as a side
effect of unrelated commands, a `TRUNCATE` header prepended to seed dumps. The
intentions are worth keeping; the shell is not.

Two problems sit on top of it, and the second is the expensive one.

1. **The chain is 20 migrations and growing**, most of them small function
   revisions from this UI cycle. A shopper-facing schema change should not mean
   reading twenty files to know the current shape.
2. **The MCP drifts the ledger.** Applying a migration through the Supabase MCP
   stamps its own version/name, so `supabase_migrations.schema_migrations` on
   eph diverges from `supabase/migrations/`. Measured 2026-08-05: **11 ledger
   versions absent from the repo, 6 repo versions absent from the ledger.** On
   the next merge, `db push` replays a repo migration whose work the drifted
   ledger says was never done, and it fails on the already-existing object. This
   is why eph "stopped auto-applying". prod is unaffected because it only ever
   sees merges to `main`, never the MCP — **eph is structurally 1:1 with prod,
   minus this drift.**

## Supabase's own squash is the wrong tool

`supabase migration squash` was the obvious candidate and was rejected after
reading the CLI source (`github.com/supabase/cli`, v2.111.0). Two findings
killed it.

**It does not do what the previous draft of this spec claimed.** That draft said
`--db-url` lets squash run without Docker. False: `squashMigrations` always
spins up a Dockerized shadow database, replays the local migration FILES into
it, and `pg_dump`s the shadow. `--db-url` only decides whether it then offers to
rewrite the remote ledger. Issue #4196 is exactly "squash with --db-url still
requires docker daemon". So squash reads local files, never the live database —
the opposite of what we want when the live database is the source of truth.

**It is lossy in precisely the places this repo cares about.** A schema dump
drops:

- **Every SQL comment** (`EXTRA_SED=/^--/d` in the CLI's `dump_schema.sh`). Our
  migration comments _are_ the documentation — the duality rule, the bag-type
  scoping, the cascade traps. A squash silently deletes all of it.
- **Top-level DML.** The RBAC matrix (`role_permissions`, `role_landing`), cron
  jobs, storage buckets, vault secrets.
- **Grants, unreliably.** Issue #2352: squash kept a `REVOKE … FROM public` but
  dropped the `anon`/`authenticated` revokes beside it, silently reopening
  access. Our sibling functions all
  `REVOKE ALL FROM PUBLIC; GRANT EXECUTE TO anon, authenticated`.

**So the tool is `pg_dump`, driven through `supabase db dump`** — which shells
to a containerised pg_dump and, unlike raw squash, exposes the two flags that
matter: `--keep-comments` (defeats the comment loss) and `--role-only` (grants).
Its sed pipeline already injects `IF NOT EXISTS`/`CREATE OR REPLACE` for
schema/table/sequence/view/function/trigger and neutralises the pg17 `\restrict`
lines. Verified via `--dry-run`, which prints the exact invocation without
connecting.

## What the snapshot must carry that a public dump drops

`supabase db dump --schema public` excludes every non-public schema — including
`extensions` — which is the trap: a public-only dump of this database **will not
apply to a fresh one**, because `public.products.embedding` is typed
`extensions.vector(1536)` and the index uses `extensions.gist_trgm_ops`. A
snapshot attempt on 2026-08-05 stripped exactly these and would have failed on
first apply.

Ground truth captured from eph the same day:

| Thing                                                                 | eph state                                        | In snapshot?                                                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `vector`, `pg_trgm` @ `extensions`                                    | referenced by `public`                           | **YES — preamble**                                                                                      |
| `ltree`, `pgcrypto`, `uuid-ossp`, `pg_stat_statements` @ `extensions` | Supabase-preinstalled, no migration creates them | No — the platform provides them on a fresh project                                                      |
| `supabase_vault`, `pg_cron`                                           | platform-managed                                 | No                                                                                                      |
| 1 cron job (`cron.job`)                                               | created outside migrations (dashboard)           | No — it is not in the chain today, so reproducing the chain must not invent it. Flagged as un-migrated. |
| `supabase_realtime` publication                                       | platform                                         | No — dump strips it, correctly                                                                          |
| 7 event triggers (`pgrst_ddl_watch`, `ensure_rls`, …)                 | all platform                                     | No — dump strips them, correctly                                                                        |
| `public`: 24 tables · 14 views · 66 indexes                           | ours                                             | YES — the dump body                                                                                     |
| RBAC `role_permissions` + `role_landing` inserts                      | top-level DML                                    | **YES — carried**                                                                                       |

So the baseline is three parts, in order:

1. **Preamble** we author — the session `SET` block and the two
   `CREATE EXTENSION IF NOT EXISTS … WITH SCHEMA "extensions"` lines. Lifted
   verbatim from the head of `20260724120000_idempotent_schema_snapshot.sql`,
   which is the proven-correct fresh-apply preamble the chain already ships.
2. **The public body** — `supabase db dump --schema public --keep-comments`.
3. **Carried DML** — the RBAC inserts, re-emitted with `ON CONFLICT DO NOTHING`.

**The DML collector must track dollar-quote depth, not column position.** The
RBAC inserts sit at column zero today, but the rule is about depth: a `values`
list or an `INSERT` inside a `$$ … $$` body must not be collected into the
baseline, where it would run on every apply. Track `$$` and `$tag$` depth and
collect only at depth zero. Print the collected statements and their count, and
FAIL if a batch containing `admin_rbac` collects none — a silent zero produces a
database where every staff permission check returns false.

## The repair path (MCP drift)

Two jobs, and only the first is bespoke.

**Pre-squash — make `db push` work again.** The ledger lists MCP-stamped
versions the repo does not have, and lacks repo versions it should. The planner
diffs `supabase_migrations.schema_migrations` against `supabase/migrations/` and
emits a `migration repair` plan: mark ledger-only versions `reverted`, mark
repo-only-but-applied versions `applied`. `supabase migration repair` takes many
versions in one call and needs only the ledger table, so it works over the
pooler without Docker.

**One case the planner must NOT guess.** `20260801040000` and `20260801050000`
are in the repo with **no ledger row at all** — not renamed, absent. Marking
them `applied` blind would lie if their DDL never landed. The planner prints
these separately as **unresolved** and refuses to include them until a human
confirms. (Checked on eph 2026-08-05: `vw_bag_totals.total` exists, `offers.sku`
exists and `offers.listing_sku` is gone — so both DID land. The planner still
does not decide it; the check is the human's, and it is cheap.)

They also matter less than they look. The snapshot dumps the LIVE database, not
a replay of these files, so drift cannot corrupt it — and the end state is one
baseline file and one ledger row, which dissolves the question entirely. This
planner is the "unblock `db push` without snapshotting yet" path.

### The plan, as it stands today

Produced by `planRepair` against the live eph ledger on 2026-08-05 — 14 matched,
4 twins paired, 11 reverted, 2 unresolved:

```txt
supabase migration repair --status reverted \
  20260729171139 20260803091106 20260803092604 20260803094640 20260803094650 \
  20260803095732 20260803102340 20260803105114 20260803111836 20260804052038 \
  20260804052157

supabase migration repair --status applied \
  20260729155328 20260803090000 20260803100000 20260804051935
```

| Repo version     | Ledger twin      | Name                                     |
| ---------------- | ---------------- | ---------------------------------------- |
| `20260729155328` | `20260729171139` | `fix_get_or_create_bag_status_ambiguity` |
| `20260803090000` | `20260803091106` | `offer_siblings`                         |
| `20260803100000` | `20260803092604` | `bag_siblings`                           |
| `20260804051935` | `20260804052038` | `sibling_group_cap`                      |

The seven remaining reverts are intermediate MCP fixes with no repo file —
`offer_siblings_logged`, `bag_siblings_logged`, `bag_siblings_payment_due`,
`offer_siblings_live_bag`, `offer_siblings_document_duality`,
`offer_siblings_bag_type_scope`, `sibling_group_cap_order_item_id` — each
already folded into the repo file that supersedes it.

**Post-snapshot — collapse the ledger to the baseline.** After the baseline file
replaces the chain, the ledger must hold exactly one row. `migration repair`
with zero version arguments truncates and re-inserts from local files, which is
the idempotent collapse. On a live database this runs against a ledger the
snapshot's objects already satisfy, so it is a history rewrite, not a schema
change — safe on eph and prod alike, because both already have the objects.

## Shape

`bun db <command>` — works in CI, hooks, sandboxes and non-interactive shells
where aliases do not. A one-line `alias db="bun db"` sits beside the existing
`supabase="bunx supabase"` for interactive use.

```txt
scripts/
├── db.ts              # parse argv, resolve context, dispatch
├── db/
│   ├── context.ts     # .env load, local|eph|prod, --db-url resolve, write guard
│   ├── snapshot.ts    # preamble + db-dump body + carried DML → baseline file
│   ├── carry.ts       # dollar-quote-depth DML collector (pure)
│   ├── repair.ts      # ledger↔repo diff → repair plan (pure) + executor
│   ├── inventory.ts   # verify a DB's public inventory against the fixture
│   ├── seed.ts        # data-only dump, portable
│   └── stack.ts       # start · stop · reset · status · dev-check
└── gen-schemas.ts     # renamed from scripts/supazod.ts
```

`scripts/supazod.ts` → `gen-schemas.ts` (`src/schemas/supazod.ts` stays the
output); `unicorn/filename-case` permits kebab, matching siblings.

### Commands

| Command                          | Behaviour                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `bun db types [--eph]`           | Types, verified, then chain schema codegen.                                                                                    |
| `bun db schemas`                 | Regenerate Zod schemas from the types file.                                                                                    |
| `bun db mg new <name>`           | Scaffold a migration; **timestamp from `date -u`**, never hand-written.                                                        |
| `bun db mg push [--eph]`         | Push. Refused for `--prod`.                                                                                                    |
| `bun db mg snapshot [--eph]`     | Preamble + `db dump --schema public --keep-comments` + carried DML → `<date -u>_baseline_schema.sql`; delete the merged files. |
| `bun db mg repair-plan <ctx>`    | Print the ledger↔repo diff and the repair it implies. Read-only.                                                               |
| `bun db mg repair <ctx>`         | Apply the plan. Confirms first; prints unresolved versions and refuses to touch them.                                          |
| `bun db mg verify [file]`        | Report idempotency gaps and diff a fresh apply's inventory against the fixture.                                                |
| `bun db seed pull [--eph]`       | Data-only dump, portable, no TRUNCATE.                                                                                         |
| `bun db start/stop/reset/status` | Local stack.                                                                                                                   |
| anything else                    | Passthrough to `bunx supabase`.                                                                                                |

`--prod` is read-only for anything altering schema or data. `mg repair` is the
one exception, because it rewrites the history table rather than the database,
and consolidating prod's ledger is the point.

### Generation verifies itself

`db types` refuses to write output failing its own checks: must contain
`export type Database`; diff vs current must be non-empty (empty ⇒ the DDL never
landed) and below a threshold (hundreds of lines ⇒ header dropped or wrong JSON
slice); `bun types` must pass afterwards.

### Verify uses a captured inventory, not trust

`db mg verify` diffs a fresh-applied baseline's `public` inventory against a
fixture captured from eph (24 tables · 14 views · 66 indexes on 2026-08-05, plus
the extension list). A dump that drops an object shows up as a count mismatch
rather than surviving to a reviewer. The fixture regenerates from eph on demand
and is committed beside the CLI.

### Seed portability

The old `pull_seed` prepended `TRUNCATE`, which fails on FK ordering rather than
leftover rows. Wrap instead:

```sql
begin;
set session_replication_role = replica;   -- defer FK and trigger checks
-- ... data ...
set session_replication_role = default;
commit;
```

## What can and cannot be verified in the agent sandbox

Recorded because this ships to `main` partly untested, by the owner's call.

- **Verifiable here:** the pure planner and collectors (unit tests), the repair
  plan (validated against the live eph ledger over the MCP/HTTPS), and the
  inventory fixture (captured over the MCP).
- **Not verifiable here:** anything invoking `pg_dump` or `supabase db dump`
  (needs Docker — absent) and anything on the Postgres wire protocol (the
  sandbox severs the handshake even with the domains allow-listed; measured
  twice on 2026-08-05, direct 5432 and pooler 6543 both `Connection closed`).
  These run in the Codespace; reviewers are the safety net.

## Sequencing

Each step leaves the repo working.

1. `context.ts` + `db.ts` with `types`, `schemas`, passthrough. Point the `db`
   package script at it.
2. Port the passthroughs `bun dev` depends on (`dev-check`, `start`, `stop`,
   `status`); confirm `bun dev` still boots.
3. Rename the generator to `gen-schemas.ts`.
4. `carry.ts` + `repair.ts` planner, both pure, both tested. Validate the repair
   plan against the live eph ledger.
5. `inventory.ts` + the committed fixture.
6. `snapshot.ts` (aborts if the local DB container is running, hashes source
   migrations before reset, and preserves carried non-configuration SQL via
   explicit markers across squashes), and the `repair` executor.
7. Delete `scripts/db/supabase.sh`; grep CI, docs, `.devcontainer`.
8. Add the `db` alias to the devcontainer as one guarded line.

## Open questions

1. Should the carried RBAC matrix stay in the baseline, or move to
   `supabase/seed.sql`? It is prod configuration, not seed data, which argues
   for the baseline — decide once.
2. Does `mg verify` fold into `bun guards`? Same ratchet, different corpus.
3. The un-migrated cron job and the dashboard-created extensions are real state
   no migration owns. Do we adopt them into the baseline preamble (making the
   repo the full truth) or leave them platform-owned and documented? Leaning
   adopt, so a fresh project is reproducible without dashboard steps.

## Schema verification before publish

Before writing the baseline into `supabase/migrations/` or deleting source
migrations, `snapshot.ts` verifies that `supabase/.temp/project-ref` matches
`NEXT_PUBLIC_SUPABASE_URL` and runs
`supabase db diff --workdir <tmp> --remote=<ref> --schema public` against a
scratch directory containing only the candidate baseline. Any non-zero exit or
unexpected SQL diff on `stdout` (without the `"No schema changes found."`
notice) aborts without modifying `supabase/migrations/`. `--skip-verify` writes
an unverified draft to `supabase/.temp/unverified_baseline_schema.sql` (leaving
`supabase/migrations/` and the remote ledger untouched, and forbidden when
`CI=true`); the CI clean apply and `supabase test db` gate lands upstack on
`chore/ci-contract-gates` (`#456`). Concurrent migration edits while a snapshot
runs are out of scope (single-operator workflow).
