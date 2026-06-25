---
name: migrate
description: "Handles workspace state migration. Use to backup state (~/.gemini/antigravity-cli, ~/.atlasrc, .env, and .gossip/*) to Cloudflare R2, or restore it."
metadata:
  version: "1.0.0"
---

# Workspace Migration Skill

Automates backing up and restoring active developer session state, configuration files, and credentials to a Cloudflare R2 bucket (`pedie-stuff`) using the edge utility `src/lib/utils/r2Edge.ts`.

## Commands

- `/migrate backup`: Ephemerally packages configuration files and pushes them to R2, deleting the previous backup first.
- `/migrate restore`: Fetches the archive from R2, unpacks it to the correct paths, and cleans up.

## Execution Sequence

### Backup Workflow (Agent Guidelines)
1. Verify that Cloudflare R2 environment variables are present (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`).
2. Run the migration script command:
   ```bash
   bun run scripts/migrate.ts backup
   ```
3. Confirm backup completion and output success metrics (archive size, timestamp) to the user.

### Restore Workflow (Agent Guidelines)
1. Ensure the remote backup exists.
2. Execute the restore command:
   ```bash
   bun run scripts/migrate.ts restore
   ```
3. Output a success summary and prompt the user to verify CLI permissions and active sessions.
