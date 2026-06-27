---
name: sitemap
description:
  "Generates or extends structured sitemap files mapping modules, paths, and
  relationships. Takes target 'pedie' or 'evershop'."
metadata:
  version: "1.0.0"
---

# Workspace Sitemap Generator Skill

Builds or extends the structural architecture map for either the Pedie project
or the Evershop module codebase.

## Command

- `/sitemap <pedie|evershop>`: Initiates semantic sitemap mapping for the
  specified target.

## Execution Sequence

1. **Target Verification**:
   - **If no target argument is provided**: The agent MUST halt and ask the user
     for confirmation: _"Would you like to map the 'pedie' workspace or the
     'evershop' workspace?"_. Do not assume a default.
2. **Pedie Semantic Mapping**:
   - Explore the `pedie` directory structure using `list_dir`.
   - Identify modules in `src/app/`, data fetchers in `src/lib/data/`,
     validation schemas in `types/`, and UI primitives.
   - Read the existing `.gossip/sitemap.json` (if present) to capture the schema
     format.
   - Analyze dependencies, routes, and database tables to update or extend the
     sitemap, writing a beautifully structured schema index to
     `.gossip/sitemap.json`.
3. **Evershop Semantic Mapping**:
   - Change directory into `.gossip/evershop`.
   - Execute `git fetch && git pull` to update the local reference repository.
   - Scan modules inside `packages/evershop/src/modules/` (e.g. `auth`,
     `catalog`, `checkout`).
   - Read or write `.gossip/evershop_sitemap.json`, indexing evershop's modular
     schema, GraphQL endpoints, controllers, and admin routes.
