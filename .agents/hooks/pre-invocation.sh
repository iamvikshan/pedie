#!/bin/bash
set -euo pipefail

if ! command -v jq &>/dev/null; then exit 0; fi
INPUT=$(cat)

SESSION_ID=$(echo "$INPUT" | jq -r '.session_id // empty')
CWD=$(echo "$INPUT" | jq -r '.cwd // empty')
[[ -z "$CWD" ]] && CWD="/workspaces/pedie"
[[ -z "$SESSION_ID" ]] && SESSION_ID="default"

CONTEXT_PARTS=()

# -- 1. Session Start Logic (Run once per session) --
SESSION_FLAG="/tmp/pedie-session-${SESSION_ID}"
if [[ ! -f "$SESSION_FLAG" ]]; then
  # Mark session as initialized
  touch "$SESSION_FLAG"

  # Manifest Check
  if [[ ! -f "${CWD}/.atlas/manifest.json" ]]; then
    CONTEXT_PARTS+=("SYSTEM DIRECTIVE: Workspace uninitialized. .atlas/manifest.json is MISSING. You MUST delegate to killua and oracle to scan the repo and generate this manifest BEFORE proceeding with the user's request.")
  fi

  # Repo memories
  MEMORIES_DIR="${CWD}/memories/repo"
  if [[ -d "$MEMORIES_DIR" ]]; then
    MEMORY_SUMMARY=""
    for f in "$MEMORIES_DIR"/*.json; do
      [[ -f "$f" ]] || continue
      SUBJECT=$(jq -r '.subject // empty' "$f" 2>/dev/null)
      FACT=$(jq -r '.fact // empty' "$f" 2>/dev/null)
      [[ -n "$SUBJECT" && -n "$FACT" ]] && MEMORY_SUMMARY="${MEMORY_SUMMARY}- ${SUBJECT}: ${FACT}\n"
    done
    MEMORY_SUMMARY=${MEMORY_SUMMARY%\\n}
    [[ -n "$MEMORY_SUMMARY" ]] && CONTEXT_PARTS+=("Project conventions:\n${MEMORY_SUMMARY}")
  fi
fi

# -- 2. Prompt Submit Logic (Run every turn) --
PROMPT=$(echo "$INPUT" | jq -r '.prompt // empty')
if [[ -n "$PROMPT" ]]; then
  MESSAGE=$(cat <<'EOF'
SYSTEM REINFORCEMENT: Follow your strict workflow. DO NOT hallucinate or invent custom subagents.
ONLY delegate to the official roster: sentry, metis, oracle, killua, ekko, aurora, forge, nova, prometheus.
Actively use your available tools to research; do not guess. Do not skip steps or lie to please.
EOF
)

  # Check for Autopilot keywords (whole words, case-insensitive)
  if echo "$PROMPT" | grep -iqE '(^|[^[:alnum:]_])(ULW|YOLO)([^[:alnum:]_]|$)'; then
    MESSAGE="${MESSAGE}\n\nMODE OVERRIDE: Autopilot mode detected. Proceed autonomously without user stops. Auto-commit after sentry approval. Present final summary when all work is done."
  fi

  # Check for anti-patterns (case-insensitive)
  PROMPT_LOWER=$(echo "$PROMPT" | tr '[:upper:]' '[:lower:]' | sed "s/[‘’]/'/g")
  if [[ "$PROMPT_LOWER" == *"without testing"* || \
        "$PROMPT_LOWER" == *"skip tests"* || \
        "$PROMPT_LOWER" == *"skip review"* || \
        "$PROMPT_LOWER" == *"don't test"* || \
        "$PROMPT_LOWER" == *"no tests"* || \
        "$PROMPT_LOWER" == *"just do it"* ]]; then
    MESSAGE="${MESSAGE}\n\nWARNING: The user's prompt suggests skipping quality gates. All tests and reviews are MANDATORY per Core Philosophy. Proceed with full quality enforcement."
  fi

  # Run Comment Checker
  if [[ -f "${CWD}/.agents/hooks/comment-checker.mjs" ]]; then
    SLOP_WARNINGS=$(bun "${CWD}/.agents/hooks/comment-checker.mjs" 2>/dev/null || true)
    if [[ -n "$SLOP_WARNINGS" ]]; then
      MESSAGE="${MESSAGE}\n\n${SLOP_WARNINGS}"
    fi
  fi

  CONTEXT_PARTS+=("$MESSAGE")
fi

# -- Compile and emit --
[[ ${#CONTEXT_PARTS[@]} -eq 0 ]] && exit 0
COMPILED=$(printf "%s\n\n" "${CONTEXT_PARTS[@]}")
COMPILED_ESCAPED=$(printf '%b' "$COMPILED" | jq -Rs '.')

cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": ${COMPILED_ESCAPED}
  }
}
EOF
exit 0
