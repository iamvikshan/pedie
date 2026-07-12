#!/usr/bin/env bash
set -euo pipefail

FILE="${FILE_PATH:-${1-}}"
[[ -z "$FILE" ]] || [[ ! -f "$FILE" ]] && exit 0
[[ ! "$FILE" =~ \.(ts|tsx|js|jsx)$ ]] && exit 0

VIOLATIONS=0

# Banned TypeScript directives
if grep -qnE '@ts-ignore|@ts-expect-error|@ts-nocheck|as unknown|: any[^a-zA-Z]|: any$' "$FILE" 2>/dev/null; then
  echo "VIOLATION: Banned TypeScript directive in $FILE"
  grep -nE '@ts-ignore|@ts-expect-error|@ts-nocheck|as unknown|: any[^a-zA-Z]|: any$' "$FILE"
  VIOLATIONS=$((VIOLATIONS + 1))
fi

# Emoji
if grep -qP '[\x{1F600}-\x{1F64F}\x{1F300}-\x{1F5FF}\x{1F680}-\x{1F6FF}]' "$FILE" 2>/dev/null; then
  echo "VIOLATION: Emoji in $FILE"
  VIOLATIONS=$((VIOLATIONS + 1))
fi

# Banned package imports
if grep -qnE "from ['\"](axios|lodash|moment|uuid|date-fns|react-use)['\"/]" "$FILE" 2>/dev/null; then
  echo "VIOLATION: Banned package import in $FILE (use native alternatives)"
  grep -nE "from ['\"](axios|lodash|moment|uuid|date-fns|react-use)['\"/]" "$FILE"
  VIOLATIONS=$((VIOLATIONS + 1))
fi

[[ $VIOLATIONS -gt 0 ]] && exit 1
exit 0