---
name: commit
description:
  "Intelligent local-only git workflow: contextual branch resolution, deep diff
  auditing, and atomic grouped commits. No network operations."
metadata:
  version: "1.0.2"
---

# Advanced Local Commit Skill

Automates local repository staging and atomic committing with strict contextual
awareness. Strictly bounded to local operations—no pushing or PR generation.

## Command

- `/commit`: Evaluates local modifications, resolves branch context, logically
  groups changes, and commits them.

## Strict Operational Rules

1. **Context & Branch Resolution**:
   - Run `git branch --show-current`.
   - Analyze the current branch. **Before creating any new branches**,
     explicitly ask the user if they want to commit to the _current_ branch or
     checkout to a _new_ one. (This allows the user to iteratively commit on an
     existing feature branch or build directly on `main`).
   - If the user requests a new branch, create it using a strict domain prefix
     (`feat/`, `chore/`, `patch/`, `refactor/`), explicitly basing it on
     `origin/main` (e.g., `git checkout -b <new-branch> origin/main`) to ensure
     a clean baseline.
   - **CRITICAL**: Branch names must NOT contain phase numbers or indicators
     (e.g., `feat/phase-1-setup` is banned; use `feat/database-foundation`).

2. **Deep Audit & Grouping**:
   - Run `git status`, `git diff`, and `git diff --cached` to inspect
     modifications.
   - Intelligently group un-staged and staged files by system domains or
     architectural layers (e.g., `api routes`, `database schema`,
     `ui components`).

3. **Atomic Staging & Committing**:
   - Stage files logically, group-by-group.
   - Commit each group independently.
   - Commit messages must use lowercase metadata formatting:
     `prefix: description` (e.g., `feat: implement r2 backup migration script`,
     `refactor: extract checkout types`).
   - Emojis are strictly banned in commit messages.

4. **Validation Integrity**:
   - Never use `--no-verify`. Linters and local pre-commit hooks must
     autonomously run fully.
   - If a hook fails during a commit, HALT the flow immediately and inform the
     user so they can fix the underlying code issue.

5. **Strict Local Boundary**:
   - STOP after committing.
   - Do NOT push to origin. Do NOT invoke any GitHub MCP tools. This skill is
     strictly for building local history.

6. **Chat Reporting**:
   - Output a clean summary in the chat containing the current active branch and
     the list of new atomic commits just created.
   - Add a brief note reminding the user they can run `/publish` when they are
     ready to push and open a PR.
   - Do NOT write a report file.
