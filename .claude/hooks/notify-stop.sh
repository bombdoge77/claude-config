#!/usr/bin/env bash
# Stop hook: macOS notification saying which task finished.
#   title:    Claude Code · <worktree or project dir> (<git branch>)
#   subtitle: Task complete
#   message:  the user's last prompt (truncated)
set -u

input=$(cat)
transcript=$(jq -r '.transcript_path // empty' <<<"$input")
cwd=$(jq -r '.cwd // empty' <<<"$input")
cwd=${cwd:-${CLAUDE_PROJECT_DIR:-$(pwd)}}

# Last prompt the user actually typed: skip meta entries, tool results and
# harness-injected messages (task notifications, reminders) that start with "<".
task=""
if [ -n "$transcript" ] && [ -f "$transcript" ]; then
  # One prompt per output line (whitespace collapsed); take the last one.
  task=$(jq -r '
    select(.type == "user" and (.isMeta | not))
    | .message.content
    | if type == "string" then .
      else (map(select(.type == "text") | .text) | join(" ")) end
    | select(length > 0 and (startswith("<") | not))
    | gsub("\\s+"; " ")
  ' "$transcript" 2>/dev/null | tail -n 1)
fi
[ ${#task} -gt 120 ] && task="${task:0:117}..."
task=${task:-Task complete}

where=$(basename "$cwd")
branch=$(git -C "$cwd" branch --show-current 2>/dev/null)
[ -n "$branch" ] && where="$where ($branch)"

osascript \
  -e 'on run argv' \
  -e 'display notification (item 1 of argv) with title (item 2 of argv) subtitle "Task complete" sound name "Glass"' \
  -e 'end run' \
  "$task" "Claude Code · $where"
