---
name: flow
description:
  "End-to-end unified pipeline: intelligent diff auditing, atomic committing,
  remote state synchronization, and synthesized PR publishing."
metadata:
  version: "1.0.0"
---

# Unified End-to-End Git Pipeline

Executes the complete lifecycle from un-staged local changes to a rigorously
validated, published Pull Request.

## Command

- `/flow`: Triggers the entire pipeline (Audit -> Branch -> Grouped Commits ->
  Sync -> Push -> PR).

## Strict Operational Rules

1. **Pre-flight Audit & Branching**:
   - Run `git status` and `git diff` to analyze un-staged and staged
     modifications.
   - Determine the primary architectural scope (e.g., cloud infrastructure, type
     safety, database).
   - Create and checkout to a new branch using a domain prefix (e.g., `feat/`,
     `chore/`, `patch/`, `refactor/`), explicitly basing the new branch on
     `origin/main` (e.g., `git checkout -b <new-branch> origin/main`) to avoid
     inheriting unrelated commits from local non-main branches.
   - **CRITICAL**: No phase indicators or numbers (e.g., `feat/phase-1` is
     banned; use descriptive names like `refactor/strict-ts-migration` or
     `feat/dokploy-redis-config`).

2. **Atomic Committing (Zero-Bypass)**:
   - Stage files logically, group-by-group, based on system domains.
   - Commit messages must use strict lowercase metadata formatting (e.g.,
     `chore: enforce bunx symlinks` or `fix: resolve auth routing`).
   - Emojis are strictly banned.
   - **Zero-Bypass**: Never use `--no-verify`. Local pre-commit hooks and type
     checks must execute successfully. If a hook fails, HALT the flow.

3. **Remote Sync & State Validation**:
   - Run `git fetch origin main`.
   - Compare local state against the remote. If the base branch is out of sync
     with `origin/main`, HALT and advise the user to rebase before proceeding to
     avoid PR merge conflicts.

4. **Context Synthesis & Payload Generation**:
   - Extract the newly created commit logs on the branch.
   - Formulate a cohesive PR Title representing the overarching domain of the
     changes. NO phase indicators.
   - Formulate a structured Markdown PR Body:
     - **Overview**: High-level technical summary of the branch's purpose.
     - **Changelog**: Logically grouped bullet points of the atomic commits.
     - **Validation**: Confirmation that pre-commit hooks passed.

5. **Network & MCP Execution**:
   - Push the new branch: `git push -u origin <current-branch>`.
   - Invoke the GitHub MCP `create_pull_request` tool targeting `main` using the
     synthesized payload.

6. **Chat Reporting**:
   - Output a concise summary containing the branch name, the atomic commit
     logs, and the final GitHub PR link directly in chat. Do NOT write a report
     file.
