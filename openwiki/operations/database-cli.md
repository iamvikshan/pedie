---
type: Reference
title: Database CLI and Migration Consolidation
description:
  Planned replacement for scripts/supabase.sh — a bun db entry point with
  explicit local, eph and prod contexts, plus the milestone squash workflow and
  what it drops. Records the verified CLI capabilities the design depends on.
tags:
  [database, supabase, cli, migrations, squash, devex, tooling, seed, supazod]
---

# Database CLI and Migration Consolidation

**Status:** designed, not built. Developer experience rather than product, so it
is not on the critical path, but the squash workflow below is the part that
currently costs real time at every milestone.

## Why

`scripts/supabase.sh` grew from a keystroke saver into a 206-line monolith. It
does env parsing with `grep` and `cut`, holds link-state logic, prunes Docker
caches as a side effect of unrelated commands, and prepends a `TRUNCATE` header
to seed dumps. The parts worth keeping are the intentions, not the shell.

Two facts shape the replacement, both verified against the installed CLI rather
than assumed.

### The local stack is optional

```
supabase migration squash  --db-url    Squashes migrations of the database specified by the connection string
supabase db dump           --db-url    Dumps from the database specified by the connection string
supabase migration repair  --db-url    Repairs migrations of the database specified by the connection string
```

Every step of the consolidation workflow accepts `--db-url`. So no Docker stack
is required for squash, dump or repair, which matters when a Codespace is out of
disk, and it matches the eph-plus-prod reality of day-to-day work.

More importantly it removes the link and unlink dance: `--db-url` is
per-invocation, so there is no global link state to hot-swap between eph and
prod. `link` is only needed for project-ref commands, which this workflow does
not use.

**Design rule: resolve a `--db-url` from the context flag; never rely on link
state.**

### What squash actually drops

`supabase migration squash` replays migrations into a shadow database and dumps
the **schema**. A schema dump reproduces tables, functions, triggers, views,
policies and grants faithfully. What it cannot reproduce is **top-level DML**,
the `INSERT` / `UPDATE` / `DELETE` a migration ran to seed or backfill data.
That is what disappears and gets hand-written back into the squashed file.

Measured across the 16 migrations present when this was written:

| Category                            | Count | Survives a schema dump            |
| ----------------------------------- | ----- | --------------------------------- |
| Top-level DML                       | 2     | **No. This is the loss.**         |
| DML inside `CREATE FUNCTION` bodies | 23    | Yes, it is part of the definition |

Both survivors are in `20260725170000_admin_rbac.sql`: the
`public.role_permissions` matrix and the `public.role_landing` map. Losing them
does not corrupt the schema. It produces a database where every staff permission
check returns false.

So the heal step is small and exact: collect top-level DML before squash,
re-emit it after, made re-appliable with `ON CONFLICT DO NOTHING`.

**The scan must track dollar-quote depth, not column position.** Matching at
column zero happens to work on today's files, but a function body formatted
differently would put an `INSERT` at column zero inside `$$ ... $$`, and the
healer would copy it into the baseline where it would run on every fresh apply.
Track `$$` and `$tag$` depth and collect only at depth zero. Print the collected
statements and their count, so a run that finds none in a batch containing
`admin_rbac` fails loudly instead of quietly producing a broken baseline.

### Idempotency injection is not the job

An earlier draft scoped the healer as regex rewriting, `CREATE TABLE` becoming
`CREATE TABLE IF NOT EXISTS` and so on. That solves a different problem. The
squashed baseline is applied to fresh databases, where `IF NOT EXISTS` matters
far less than it does in a forward migration, and regex rewriting a 1000-line
schema file is the riskiest operation either draft proposed. Keep a `verify`
that reports, including the fresh-apply extension trap (`vector`, and `pg_trgm`
with `SCHEMA extensions`), and leave rewriting behind an opt-in `--fix`.

## Shape

`bun db <command>` is the entry point. It works in CI, git hooks, agent
sandboxes and non-interactive shells, where aliases do not exist. A one-line
`alias db="bun db"` sits beside the existing `supabase="bunx supabase"` alias
for interactive use; it is a plain alias, not a dispatcher.

```txt
scripts/
├── db.ts              # parse argv, resolve context, dispatch
├── db/
│   ├── context.ts     # .env loading, local | eph | prod | mcp, --db-url, write guard
│   ├── types.ts       # gen types (CLI or MCP), verify, write, then chain schemas
│   ├── seed.ts        # data-only dump, portable
│   ├── migrate.ts     # new · push · squash · repair · verify
│   └── stack.ts       # start · stop · reset · status · dev-check
└── gen-schemas.ts     # renamed from scripts/supazod.ts
```

`scripts/supazod.ts` and `src/schemas/supazod.ts` are the generator and its
output, and the names are one character apart in the middle of a path. Rename
the generator to `gen-schemas.ts` and name the command `bun db schemas`.
`unicorn/filename-case` permits both camelCase and kebab-case, so kebab matches
the sibling scripts.

### Commands

| Command                          | Behaviour                                                         |
| -------------------------------- | ----------------------------------------------------------------- |
| `bun db types [--eph\|--mcp]`    | Types, verified, then chain schema codegen.                       |
| `bun db schemas`                 | Regenerate Zod schemas from the existing types file.              |
| `bun db mg new <name>`           | Scaffold a migration already carrying the laws.                   |
| `bun db mg push [--eph]`         | Push. Refused for `--prod`.                                       |
| `bun db mg squash [--eph]`       | Squash, carry top-level DML forward, verify. No Docker needed.    |
| `bun db mg repair <ctx>`         | Rewrite migration history. Confirms first.                        |
| `bun db mg verify [file]`        | Report idempotency, Principle 13, extension and view-option gaps. |
| `bun db seed pull [--eph]`       | Data-only dump, portable, no TRUNCATE and no reset.               |
| `bun db start/stop/reset/status` | Local stack.                                                      |
| anything else                    | Passthrough to `bunx supabase`.                                   |

`--prod` is read-only for anything altering schema or data. `mg repair` is the
deliberate exception, because it rewrites the migration history table rather
than the database, and consolidating prod's history is the point of the
exercise. It confirms first and prints the versions it will rewrite.

### Generation verifies itself

Every failure mode in type generation is silent, so `db types` refuses to write
output that fails its own checks: the result must contain
`export type Database`; the diff against the current file must be non-empty
(empty means the DDL never landed on the target) and below a threshold (hundreds
of lines means the header was dropped or a JSON unwrap took the wrong slice);
and `bun types` must pass afterwards, which it now can, because both generated
files are typechecked.

### Seed portability

The old `pull_seed` prepended `TRUNCATE`. Loading a data-only dump into a
similarly shaped database fails on foreign-key ordering, not on leftover rows,
so wrap it instead:

```sql
begin;
set session_replication_role = replica;   -- defer FK and trigger checks
-- ... data ...
set session_replication_role = default;
commit;
```

`db dump` already supports `--use-copy` and `--exclude` for shaping the
contents.

## Sequencing

Each step leaves the repo working, so this can land as several small changes.

1. `scripts/db/context.ts` with `.env` loading, contexts, `--db-url` resolution
   and the write guard, plus `scripts/db.ts` with `types`, `schemas` and
   passthrough. Point the `db` package script at it.
2. Port the passthroughs `bun dev` depends on (`dev-check`, `start`, `stop`,
   `status`) and confirm `bun dev` still boots before going further.
3. Rename the generator to `gen-schemas.ts`.
4. `seed pull`, without the TRUNCATE header.
5. `mg new` scaffolding and `mg verify`. Run verify across every existing
   migration and read each finding before believing it; assume the first draft
   over-matches.
6. `mg squash` with DML carry-forward, validated by squashing against eph and
   diffing the object inventory against `pg_catalog`.
7. Delete `scripts/supabase.sh` and grep CI, docs and `.devcontainer`.
8. Add the `db` alias to the devcontainer as one guarded line.

## Open questions

1. Should the squashed baseline keep the carried DML, or should the RBAC matrix
   move to `supabase/seed.sql`? It is prod configuration rather than seed data,
   which argues for the migration, but it is worth deciding once.
2. Does `mg verify` fold into `bun guards`? Same ratchet idea on a different
   corpus.
3. Should `db reset` re-apply the eph order-module objects? eph drift is
   documented in the pedie skill and recurs every session; a `db eph sync` that
   replays the branch's DB objects would remove a manual step.
