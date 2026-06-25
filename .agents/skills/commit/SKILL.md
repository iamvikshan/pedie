---
name: commit
description: "Performs atomic git staging, checks out to a descriptive branch, commits with metadata grouping, verifies linters/tests, and opens a GitHub PR targeting main."
metadata:
  version: "1.0.0"
---

# Atomic Commit and PR Skill

Automates repository staging, conventional grouping, testing validation, and remote PR submission.

## Command

- `/commit`: Checks git tree status, groups modifications, prompts for branch purpose, commits, pushes, and opens a GitHub PR.

## Strict Operational Rules

1. **Audit Phase**:
   - Run `git status` and `git diff` to inspect modifications. Group changes by system domains (e.g. `catalog`, `db`, `checkout`, `ui`).
2. **Branch Management**:
   - Create and checkout to a new branch with a prefix matching the primary change domain: `feat/<name>`, `chore/<name>`, `patch/<name>`, `refactor/<name>`.
   - **CRITICAL**: The branch name must NOT contain phase numbers or indicators (e.g., `feat/phase-1-setup` is PROHIBITED; use `feat/database-foundation`).
3. **Atomic Grouping & Staging**:
   - Stage files group-by-group.
   - Commit messages must use lowercase metadata formatting: `prefix: description` (e.g., `feat: implement r2 backup migration script`). Emojis are strictly banned.
4. **Zero-Bypass Verification**:
   - Never use `--no-verify`. Linters and pre-commit hooks must run fully.
5. **PR Submission**:
   - Push to origin.
   - Call the GitHub MCP `create_pull_request` tool to open a PR targeting `main`.
   - The PR title and body must contain NO phase indicators (e.g., "feat: phase 2" is prohibited).
6. **Chat Reporting**:
   - Output a summary of the branch name, commit logs, and the PR link directly in chat. Do not write a gossip report file for this task.
