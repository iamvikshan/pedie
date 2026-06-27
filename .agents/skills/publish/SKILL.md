---
name: publish
description:
  "Handles remote synchronization, intelligent PR payload generation from commit
  histories, and rigorous pre-publish validation."
metadata:
  version: "1.0.0"
---

# Advanced PR Publishing Skill

Automates the network synchronization, payload construction, and PR submission
process with strict state validation.

## Command

- `/publish`: Synchronizes with the remote, analyzes branch history, pushes
  code, and generates a structured GitHub Pull Request.

## Strict Operational Rules

1. **State & Sync Validation**:
   - Run `git status`. Ensure the working tree is completely clean. If
     uncommitted changes exist, HALT and instruct the user to run `/commit`.
   - Run `git fetch origin main`. Check if the current branch is behind
     `origin/main`. If it is behind, HALT and advise the user to rebase before
     publishing to prevent merge conflicts.
2. **Context Extraction**:
   - Execute `git log origin/main..HEAD` to extract all local commits on the
     current branch.
   - Analyze the commit messages to understand the architectural scope (e.g.,
     infrastructure migrations, strict type configurations, service
     integrations).
3. **PR Payload Construction**:
   - **Title**: Synthesize a concise, conventional PR title based on the primary
     domain of the commits (e.g.,
     `feat: integrate cloudflare r2 backup service`). NO phase indicators or
     numbers.
   - **Body**: Generate a structured markdown body containing:
     - **Overview**: A high-level, technical summary of the changes.
     - **Changelog**: A bulleted list of the commits, logically grouped (e.g.,
       Infrastructure, Configs, Features).
     - **Validation**: A standard note confirming that local pre-commit hooks
       and type checks passed.
4. **Network Execution**:
   - Push the current branch to origin: `git push -u origin <current-branch>`.
   - _Note: If the push is rejected due to a rewritten history (e.g., a local
     rebase), ask the user for permission to force-push._
5. **GitHub Integration**:
   - Invoke the GitHub MCP `create_pull_request` tool using the constructed
     Title and Body, targeting `main`.
6. **Chat Reporting**:
   - Output the GitHub PR link and the exact PR title directly in chat. Do NOT
     write a report file.
