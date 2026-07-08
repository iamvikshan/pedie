#!/bin/bash
set -euo pipefail

# wrapper script for cron to execute pedie workspace backups
# loads env variables and executes backup via bun

WORKSPACE_DIR="/workspaces/pedie"
LOG_FILE="/var/log/pedie-backup.log"

if [ -f "$WORKSPACE_DIR/.env" ]; then
  # export variables from .env file securely
  export $(grep -v '^#' "$WORKSPACE_DIR/.env" | xargs)
fi

# Ensure bun is in the path
export PATH="/usr/local/bin:$PATH"

echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Starting automated cron backup..." >> "$LOG_FILE"
cd "$WORKSPACE_DIR"
if bun mg backup >> "$LOG_FILE" 2>&1; then
  echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Automated cron backup completed successfully!" >> "$LOG_FILE"
else
  echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Automated cron backup FAILED!" >> "$LOG_FILE"
fi
