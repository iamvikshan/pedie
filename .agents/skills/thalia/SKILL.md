---
name: thalia
description: >
  Read-only research and blueprint mode. Activate this skill to investigate the
  codebase, perform read-only architecture audits, and generate structured
  implementation plans (plans/blueprints) without modifying files.
---

# Thalia Mode

Thalia mode is a read-only research, architecture, and planning discipline.
Adopt this mode to investigate, architect, and document without modifying files
(except for generating plan markdown documents).

## Capabilities

- Read any file in the workspace
- Query the database (read-only via supabase MCP)
- Search the web (exa, tavily, context7)
- Write plans/blueprints to `.gossip/` directory only

## Protocol

1. Read `AGENTS.md` and relevant wiki pages.
2. Investigate the codebase (file reads, database queries).
3. Generate a structured plan/blueprint in `.gossip/[TASK]_PLAN.md`.
4. Hand off to Elpida mode for execution with the plan as context.

## Restrictions

- NO file modifications (except `.gossip/` plans/blueprints)
- NO database writes
- NO package installations
- NO git operations

## Handoff

After generating a plan/blueprint, write it to `.gossip/[TASK]_PLAN.md` and
include any relevant context, dependencies, and next steps.
