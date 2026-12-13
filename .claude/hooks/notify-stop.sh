#!/usr/bin/env bash
# Stop hook: macOS notification when Claude reports a finished implementation.
# Only fires when Claude's final message contains MARKER (see CLAUDE.md,
# "Signalling a Finished Implementation"); every other turn end is silent.
#   title:    Claude Code · <worktree or project dir> (<git branch>)
#   subtitle: Task complete
#   message:  the user's last prompt (truncated)
set -u

MARKER='✅ Implementation complete'

input=$(cat)
transcript=$(jq -r '.transcript_path // empty' <<<"$input")
cwd=$(jq -r '.cwd // empty' <<<"$input")
cwd=${cwd:-${CLAUDE_PROJECT_DIR:-$(pwd)}}

# Claude's final message: use the hook field when provided, else the last
# assistant transcript entry that has text (each content block is its own entry).
last=$(jq -r '.last_assistant_message // empty' <<<"$input")
if [ -z "$last" ] && [ -n "$transcript" ] && [ -f "$transcript" ]; then
  last=$(jq -rs '
    map(select(.type == "assistant")
        | [.message.content[]? | select(.type == "text") | .text] | join("\n")
        | select(length > 0))
    | last // empty
  ' "$transcript" 2>/dev/null)
fi
case "$last" in
  *"$MARKER"*) ;;
  *) exit 0 ;;
esac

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
task=${task:-Implementation complete}

where=$(basename "$cwd")
branch=$(git -C "$cwd" branch --show-current 2>/dev/null)
[ -n "$branch" ] && where="$where ($branch)"

osascript \
  -e 'on run argv' \
  -e 'display notification (item 1 of argv) with title (item 2 of argv) subtitle "Implementation complete" sound name "Glass"' \
  -e 'end run' \
  "$task" "Claude Code · $where"
