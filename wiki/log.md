# Chronological Operations Log

TL;DR: **Chronological log of documentation ingestion, updates, and lint
audits.**

## [2026-06-27] ingest | pricing boundary clamp and migration security tests

Clamped the storefront checkout-price formula in
`supabase/migrations/20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql`
so half-hundred boundaries (e.g. KES 1050) can no longer round above the
original retail or sale price. Updated `wiki/catalog.md` to document the
`LEAST(..., source)` boundary guard. Added co-located static coverage for the
security-critical foundation core and transactional trigger migrations,
asserting privilege protection, RLS enablement, and promotion/stock guard
patterns.

## [2026-06-27] ingest | database security & integrity hardening completed

Audited and consolidated Phase 1.7 security hardening and database integrity
rules directly into the first eight migration files (making them fully
born-secure on execution). Revoked execution rights on SECURITY DEFINER triggers
from `PUBLIC`, set explicit search paths (`search_path = ''`), split hybrid cart
policies to support safe guest tracking under `TO public`, added strict CHECK
constraints on the `promotions` rules engine, converted order/item totals to
stored generated columns, and isolated admin views with explicit
`public.is_admin()` constraints. Aligned `wiki/roadmap.md` and logging.

## [2026-06-27] ingest | database flattened views completed

Audited and validated the implemented Phase 1.6 database views
`vw_storefront_offers` and `vw_admin_offers_grid`. Logged performance
optimizations via bypass of RLS N+1 row evaluation for public storefront reads,
and strict information security confining margins and sensitive landed cost
metrics strictly to administrative permissions via caller-security base tables.
Aligned the master execution roadmap in `wiki/roadmap.md` and finalized the
database bootstrap milestone.

## [2026-06-27] ingest | database transactional triggers completed

Audited and validated the implemented Phase 1.5.1 database transactional
triggers. Logged PL/pgSQL stock decrement and promotion usage tracking trigger
definitions, noting how exclusive row-level locking via `SELECT ... FOR UPDATE`
prevents concurrency double-sell race conditions. Blueprinted the Phase 1.6
database views for high-performance storefront and admin querying. Aligned the
master execution roadmap in `wiki/roadmap.md`.

## [2026-06-26] ingest | database orders engine migration completed

Audited and validated the implemented Phase 1.5 database Promotions & Order
Engine. Logged Schema.org Order enum, promotions table structure (noting strict
Admin-only RLS policy), and orders snapshot columns in the validation report.
Blueprinted the Phase 1.5.1 Transactional Triggers with concurrency prevention
locks. Aligned the master execution roadmap in `wiki/roadmap.md`.

## [2026-06-26] ingest | database cart engine migration completed

Audited and validated the implemented Phase 1.4 database-backed Cart Engine.
Logged exact schemas, unique index constraints, performance indexing, and
unified RLS session structures handling both authenticated and anonymous guest
profiles in the validation report. Aligned the master execution roadmap in
`wiki/roadmap.md` with completed realities and proposed downstream development
sequence.

## [2026-06-26] ingest | database eav engine migration completed

Audited and validated the implemented Phase 1.3 Entity-Attribute-Value (EAV)
engine. Logged exact constraints such as the unique constraint
`UNIQUE (product_id, attribute_id)`, RLS security policies, and recursive
performance overhead in the validation report. Aligned the master execution
roadmap in `wiki/roadmap.md` with completed realities.

## [2026-06-26] ingest | database core foundation completed

Audited and verified the implemented Phase 1 base schema foundation in the
pristine database environment. Logged exact constraints, triggers, indexes, and
RLS policies in the execution report. Aligned the master execution roadmap in
`wiki/roadmap.md` with current reality and clean-slate downstream consequences.

## [2026-06-26] ingest | git publishing sub-command refactoring

Refactored the monolithic git command into a modular architecture: /commit
(local-only iterative flow), /publish (remote push and PR flow), and /flow (full
classical end-to-end automation flow). Updated SKILL.md and AGENTS.md
accordingly.

## [2026-06-25] lint | workspace migration and security audit

## [2026-06-25] ingest | custom automation skills

Designed and implemented custom developer workspace automation skills (/migrate,
/commit, /scaffold, and /sitemap) in the .agents/skills/ directory. Created a
Bun-native migration script for Cloudflare R2 backup/restore, and updated
AGENTS.md guidelines.

## [2026-06-24] ingest | pedie 3.0 master execution roadmap

Synthesized four `.gossip/` reconnaissance audits into a comprehensive 5-phase
master roadmap at `wiki/roadmap.md`. Archived the legacy roadmap to
`.archive/roadmap-archive.md`. Phases cover database schema migration, type
alignment, admin control plane, storefront SEO JSON-LD, and hybrid cart/checkout
pipeline.

## [2026-06-21] ingest | .99 pricing rounding trigger

## [2026-06-20] lint | straggler colocation and transition to ephemeral reporting

## [2026-06-20] ingest | wiki-assimilation

Assimilated fragmented legacy documentation into the new structured root-level
`wiki/` directory:

- Created sitemap catalog `wiki/index.md`.
- Created operations log `wiki/log.md`.
- Migrated legacy `docs/ROADMAP.md` to `wiki/roadmap.md` (evicted completed
  phases/detours to `.archive/roadmap-archive.md` to stay under 254 lines).
- Migrated catalog systems to `wiki/catalog.md`.
- Migrated database and migration systems to `wiki/database.md`.
- Migrated application architecture and typing boundaries to
  `wiki/architecture.md`.
- Migrated styling and design tokens to `wiki/design.md`.
- Migrated transaction ledgers and fulfillment workflows to `wiki/logistics.md`.
- Relocated business plan to `.github/business-plan.md`.
- Restructured README.md with centered badge and quote tags.
- Deprecated and removed all files under the legacy `docs/` directory and root
  `REPORT.md`.
- Configured Husky hook to auto-generate project tree under `wiki/tree.md`.

## See also

- [index.md](index.md) - Sitemap catalog of all wiki pages.
- [roadmap.md](roadmap.md) - Administrative overhaul roadmap.
