#!/usr/bin/env bash
# Two modes, both read hook JSON on stdin:
#   mark  (PostToolUse on Write|Edit): record that a lintable frontend file changed this turn
#   check (Stop): if anything was marked, run ESLint and send failures back to Claude
set -u

input=$(cat)
session=$(jq -r '.session_id // "default"' <<<"$input")
marker="${TMPDIR:-/tmp}/claude-lint-pending-$session"
project="${CLAUDE_PROJECT_DIR:-$(pwd)}"

case "${1:-}" in
  mark)
    file=$(jq -r '.tool_input.file_path // .tool_response.filePath // empty' <<<"$input")
    case "$file" in
      "$project"/frontend/*.js|"$project"/frontend/*.jsx|"$project"/frontend/*.ts|"$project"/frontend/*.tsx)
        case "$file" in */node_modules/*|*/dist/*) exit 0 ;; esac
        touch "$marker" ;;
    esac
    exit 0
    ;;

  check)
    [ -f "$marker" ] || exit 0
    rm -f "$marker"

    eslint="$project/frontend/node_modules/.bin/eslint"
    if [ ! -x "$eslint" ]; then
      jq -n '{systemMessage: "Lint skipped: ESLint not installed (run npm install --prefix frontend)"}'
      exit 0
    fi

    if output=$(cd "$project/frontend" && "$eslint" . 2>&1); then
      jq -n '{systemMessage: "ESLint passed"}'
      exit 0
    fi

    # Already continuing because of this hook: report, don't block again (avoids loops).
    if [ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ]; then
      jq -n --arg out "$output" '{systemMessage: ("ESLint still failing:\n" + $out)}'
      exit 0
    fi

    jq -n --arg out "$output" \
      '{decision: "block", reason: ("ESLint found problems in frontend/ after your changes. Fix them:\n\n" + $out)}'
    exit 0
    ;;
esac
