#!/usr/bin/env bash
set -euo pipefail

WORKSPACE_RULES="/workspaces/pedie/.agents/rules"
WORKSPACE_HOOKS="/workspaces/pedie/.agents/hooks"
GLOBAL_RULES="${HOME}/.gemini/config/rules"

echo "=== Processing Local Lifecycle Hooks ==="
if [ -d "$WORKSPACE_HOOKS" ]; then
  chmod +x "$WORKSPACE_HOOKS"/*.sh 2>/dev/null || true
  echo "[OK] Workspace hooks made executable."
else
  echo "[INFO] No workspace hooks found."
fi

echo ""
echo "=== Synchronizing Global Rules Only ==="
mkdir -p "$GLOBAL_RULES"

if [ -d "$WORKSPACE_RULES" ]; then
  for rule_path in "$WORKSPACE_RULES"/*; do
    if [ -f "$rule_path" ]; then
      rule_name=$(basename "$rule_path")
      target_rule="$GLOBAL_RULES/$rule_name"
      
      rm -f "$target_rule"
      cp -p "$rule_path" "$target_rule"
      echo "  -> Rule mirrored: $rule_name"
    fi
  done
else
  echo "[WARN] Workspace rules directory not found at $WORKSPACE_RULES"
fi

echo ""
echo "=== Post-Sync Mirror Check ==="
ls -1 "$GLOBAL_RULES/" || echo "No rules found."
