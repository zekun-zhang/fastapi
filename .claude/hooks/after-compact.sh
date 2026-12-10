#!/usr/bin/env bash
# SessionStart (matcher: compact): re-inject the rules that tend to get lost
# when a long conversation is summarized.
cat <<'EOF'
Rules for this repo (re-read after compaction):
- Work only in a git worktree under .claude/worktrees/, branched from HEAD. Merge back only when the user approves.
- Read docs/decisions.md before asking anything. One approval per plan; then run it to the end (commit, merge into claude/practical-maxwell-905eed, push, publish) without asking again. Mid-task requests go into games/BACKLOG.md. End with status, not questions.
- Research it yourself every time; evaluate the user's files against official recommendations and say what to improve.
- Games: never use speechSynthesis; recorded clips only. Car sounds: OpenGameArt, CC0, no login (decided, don't ask again).
- Once a decision is made, act on it; don't ask the same question again.
EOF
