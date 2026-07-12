#!/usr/bin/env bash
set -euo pipefail

FILE="${FILE_PATH:-${1-}}"
[[ -z "$FILE" ]] || [[ ! -f "$FILE" ]] && exit 0
[[ ! "$FILE" =~ \.(ts|tsx|js|jsx|css)$ ]] && exit 0

if command -v oxfmt &>/dev/null; then
  oxfmt --write "$FILE" 2>/dev/null || true
elif command -v bun &>/dev/null; then
  bun run f 2>/dev/null || true
fi

exit 0