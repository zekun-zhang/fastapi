#!/usr/bin/env bash
# Stop: fast checks on game files changed in this worktree. Blocks the stop
# (exit 2, reason on stderr) if a changed game page adds machine voice or has
# a JavaScript syntax error. Full Playwright runs belong to the QA step.
in=$(cat)
[ "$(jq -r '.stop_hook_active // false' <<<"$in")" = "true" ] && exit 0
root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$root" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
changed=$( { git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | grep -E '^games/[^/]+/index\.html$' | sort -u)
[ -z "$changed" ] && exit 0
fail=""
for f in $changed; do
  [ -f "$f" ] || continue
  if [ "$f" != "games/xiaoxiao-gongdi/index.html" ] && grep -qE 'speechSynthesis|SpeechSynthesisUtterance' "$f"; then
    fail+="$f uses speechSynthesis (machine voice). "
  fi
  if ! node -e '
    const fs=require("fs"), vm=require("vm");
    const html=fs.readFileSync(process.argv[1],"utf8");
    const re=/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi; let m, i=0;
    while((m=re.exec(html))){ i++; try{ new vm.Script(m[1],{filename:"script"+i}); }catch(e){ console.error(process.argv[1]+" script "+i+": "+e.message); process.exit(1); } }
  ' "$f" 2>/tmp/stop-check-err.txt; then
    fail+="$(cat /tmp/stop-check-err.txt) "
  fi
done
if [ -n "$fail" ]; then
  echo "Game check failed: $fail Fix it before finishing." >&2
  exit 2
fi
exit 0
