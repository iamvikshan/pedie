# Files

- [Admin Workspace Architecture](admin.md) - Canonical architecture and build plan for the Pedie admin back office (v0.0.0-alpha.3+): single-app route-group layout and separation rules, the decided stack, database security via RLS + authorize() (admin objects folded into public, not a separate schema), staff RBAC, the tiered module map, the unified design-token contract, phasing, and vetted reference good-to-haves. This page is the source of truth for the admin; ROADMAP.md carries only the lean priority-0 pointer.

- [Application Architecture Overview](overview.md) - Deep dive into the architectural principles, directory import boundaries, three-layer import maps, and data flow patterns of the Pedie system.
- [shadcn Base UI Migration Plan](shadcn-migration.md) - Corrected plan for moving Pedie's UI onto coss ui (Base UI) after the first attempt was reverted. Records why it was reverted, the locked token decisions, the particle-to-surface map, the gaps coss does not cover (deferred, to be built as first-party particles), the group scoping, and the guards that now make the failure mode impossible to repeat.

- [Repository Source Map](source-map.md) - Structural layout of the Pedie repository, key modules, routing configurations, database schemas, and tool paths.
