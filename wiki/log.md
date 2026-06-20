# Chronological Operations Log

TL;DR: **Chronological log of documentation ingestion, updates, and lint
audits.**

## [2026-06-20] ingest | wiki-assimilation

Assimilated fragmented legacy documentation into the new structured root-level
`wiki/` directory:

- Created sitemap catalog `wiki/index.md`.
- Created operations log `wiki/log.md`.
- Migrated legacy `REPORT.md` to `wiki/report.md` (evicted historical entries to
  `.archive/report-archive.md` to stay under 254 lines).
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
- [report.md](report.md) - Engineering progress report.
