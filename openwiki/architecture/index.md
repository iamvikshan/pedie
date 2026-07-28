---
type: Documentation Index
title: "Architecture"
description: "Files and subdirectories in Architecture."
---

# Files

- [Admin Workspace Architecture](admin.md) - Canonical architecture and build
  plan for the Pedie admin back office (v0.0.0-alpha.3+): single-app route-group
  layout and separation rules, the decided stack, database security via RLS +
  authorize() (admin objects folded into public, not a separate schema), staff
  RBAC, the tiered module map, the unified design-token contract, phasing, and
  vetted reference good-to-haves. This page is the source of truth for the
  admin; ROADMAP.md carries only the lean priority-0 pointer.

- [Application Architecture Overview](overview.md) - Deep dive into the
  architectural principles, directory import boundaries, three-layer import
  maps, and data flow patterns of the Pedie system.
- [shadcn Base UI Migration Plan](shadcn-migration.md) - Working plan for
  retiring Pedie's legacy UI primitives in favour of themed shadcn Base UI
  components. Records what the bootstrap PR landed, the per-primitive migration
  recipe, the remaining primitive inventory with call-site counts, the API
  deltas that bite during a swap, and the definition of done.

- [Repository Source Map](source-map.md) - Structural layout of the Pedie
  repository, key modules, routing configurations, database schemas, and tool
  paths.
