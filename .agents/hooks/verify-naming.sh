#!/usr/bin/env bash
set -euo pipefail

FILE="${FILE_PATH:-${1-}}"
[[ -z "$FILE" ]] && exit 0

BASENAME=$(basename "$FILE")

# .ts files must be camelCase
if [[ "$BASENAME" == *.ts ]] && [[ "$BASENAME" != *.test.ts ]] && [[ "$BASENAME" != *.d.ts ]]; then
  STEM="${BASENAME%.ts}"
  if [[ "$STEM" =~ [-_] ]]; then
    echo "BLOCKED: .ts files must be camelCase. Got: $BASENAME"
    exit 1
  fi
fi

# .tsx files must be kebab-case
if [[ "$BASENAME" == *.tsx ]] && [[ "$BASENAME" != *.test.tsx ]]; then
  STEM="${BASENAME%.tsx}"
  if [[ "$STEM" =~ [A-Z] ]]; then
    KEBAB=$(echo "$STEM" | sed -r 's/([A-Z])/-\L\1/g' | sed 's/^-//')
    echo "BLOCKED: .tsx files must be kebab-case. Got: $BASENAME"
    echo "Rename to: ${KEBAB}.tsx"
    exit 1
  fi
fi

exit 0