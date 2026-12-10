#!/usr/bin/env bash
# PreToolUse (Edit|Write): deny edits that add browser machine voice
# (speechSynthesis / SpeechSynthesisUtterance) to files under games/.
# Only new uses are blocked, so files that still contain old uses stay editable.
in=$(cat)
f=$(jq -r '.tool_input.file_path // empty' <<<"$in")
case "$f" in */games/*) ;; *) exit 0 ;; esac
pat='speechSynthesis|SpeechSynthesisUtterance'
count() { grep -oE "$pat" | wc -l; }
tool=$(jq -r '.tool_name // empty' <<<"$in")
if [ "$tool" = "Write" ]; then
  new=$(jq -r '.tool_input.content // ""' <<<"$in" | count)
  old=0; [ -f "$f" ] && old=$(count < "$f")
else
  new=$(jq -r '[.tool_input.new_string // "", (.tool_input.edits // [] | .[].new_string)] | join("\n")' <<<"$in" | count)
  old=$(jq -r '[.tool_input.old_string // "", (.tool_input.edits // [] | .[].old_string)] | join("\n")' <<<"$in" | count)
fi
if [ "$new" -gt "$old" ]; then
  jq -n '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:"The games must never use the browser machine voice (speechSynthesis). Use a recorded clip from audio/ (gen_voice.js + embed_audio.py); a line without a clip stays silent."}}'
fi
exit 0
