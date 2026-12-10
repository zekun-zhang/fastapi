#!/usr/bin/env bash
# PreToolUse (Edit|Write|NotebookEdit): deny edits to files in a git repo's main
# checkout. Linked worktrees and paths outside any repo are allowed.
f=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
[ -z "$f" ] && exit 0
d=$(dirname "$f")
while [ ! -d "$d" ]; do d=$(dirname "$d"); done
git -C "$d" rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
gd=$(git -C "$d" rev-parse --absolute-git-dir)
common=$(git -C "$d" rev-parse --path-format=absolute --git-common-dir)
if [ "$gd" = "$common" ]; then
  top=$(git -C "$d" rev-parse --show-toplevel)
  jq -n --arg r "This file is in the main checkout ($top). Create or enter a git worktree under .claude/worktrees/ (EnterWorktree, branched from HEAD) and edit there." \
    '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
fi
exit 0
