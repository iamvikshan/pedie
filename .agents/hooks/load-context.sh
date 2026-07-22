#!/usr/bin/env bash
set -euo pipefail

# Inject wiki index
if [[ -f "openwiki/index.md" ]]; then
  echo "--- WIKI INDEX (reference) ---"
  head -50 "openwiki/index.md"
  echo "--- END WIKI INDEX ---"
fi

# Git context
if command -v git &>/dev/null; then
  BRANCH=$(git branch --show-current 2>/dev/null || echo "unknown")
  echo "--- GIT CONTEXT ---"
  echo "Branch: $BRANCH"
  echo "--- END GIT CONTEXT ---"
fi

# MCP priority reminder
echo "--- MCP PRIORITY ---"
echo "1. supabase  2. context7  3. exa  4. tavily  5. github"
echo "PROHIBITED: built-in web tools unless 2+3+4 all fail"
echo "--- END MCP PRIORITY ---"

exit 0