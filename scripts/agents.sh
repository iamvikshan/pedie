#!/usr/bin/env bash
set -euo pipefail

WORKSPACE_HOOKS="/workspaces/pedie/.agents/hooks"

echo "=== Processing Local Lifecycle Hooks ==="
if [ -d "$WORKSPACE_HOOKS" ]; then
  chmod +x "$WORKSPACE_HOOKS"/*.sh 2>/dev/null || true
  echo "[OK] Workspace hooks made executable."
else
  echo "[INFO] No workspace hooks found."
fi
