# Skills: FastAPI fork (whole repo)

Every skill and plugin that applies to work in this repository, and whether we use it. Sub-projects keep their own list: `games/bianbianche/SKILLS.md` (3D 变变车); 2D 变变车 and 小小工地 get theirs with their briefs. Update this file whenever a skill is added, removed or replaced. Last checked 2026-12-10.

Status: **in use** · **planned** (chosen, not installed yet) · **not used** (with why).

## Project scope (installed for this repo, tracked in git)

| Skill / plugin | Source | For | Version fit | Status |
|---|---|---|---|---|
| `agent-skills@addy-agent-skills` (26 skills, 5 agents) | addyosmani/agent-skills, MIT, v0.6.19 | spec, plan, TDD, review, docs/ADRs, CI, shipping for FastAPI and general engineering; job → skill table in `CLAUDE.md` | language-neutral | in use |
| `game-eval` (draft) | ours, `games/.claude/skills/game-eval` | game checks | n/a | being replaced by Game Studios + test skills (see `games/bianbianche/SKILLS.md`) |

## User scope (load in every project; what this repo does with them)

| Skill / plugin | Source | Status here | Why |
|---|---|---|---|
| `superpowers` (brainstorming, writing-plans, TDD, subagent-driven-development, …) | obra/superpowers | proposed: disable for this repo | overlaps agent-skills and Game Studios; two workflows make agents waver |
| `product-management`, `design`, `engineering`, `data` | Anthropic official plugins | not used | rule: official skills are only a fallback; agent-skills and game skills cover these jobs |
| `skill-creator` | Anthropic | in use when building or testing a skill | best tool for skill evals |
| `claude-api` | built in | not used | no Claude API code here |
| `artifact-design`, `artifact-capabilities` | built in | in use | publishing the games as claude.ai artifacts |
| `code-review`, `simplify`, `security-review` | built in | not used (default); allowed when asked | agent-skills `code-review-and-quality` is the default reviewer |
| `run`, `init`, `update-config`, `fewer-permission-prompts`, `loop` | built in | in use when needed | harness utilities |
| `finance`, `legal`, `equity-research`, `pdf-viewer`, `productivity`, `brightdata-plugin`, `audiorective`, `game-trend-skills` | plugins | not used | unrelated to this repo |
| personal skills (`conversation-closure`, `influence-map`, `decision-making`, `thorough-research`, `book-summary`, notes skills, …) | synced from claude.ai | not used for repo work | personal knowledge work; `thorough-research` may be used for research questions |

## Base skills (default unless disabled, installed 2026-12-10, pinned in `skills-lock.json`)

| Skill | Source | Scope | For | Status |
|---|---|---|---|---|
| find-skills | vercel-labs/skills (MIT) | project `.claude/skills/` | Standard way to search for skills before any task | in use (default) |
| grilling | mattpocock/skills (MIT) | project | Question the user until a spec is clear | in use (default) |
| chief-of-staff | mattpocock/skills (MIT, "in-progress" in source repo) | project | Delegate to agents; dated wiki in `docs/wiki/` | in use (default); wiki merge of decisions/agent-runs/handoffs pending user OK |
| handoff | mattpocock/skills (MIT) | project | Handoff doc on session break/compaction; save to `docs/handoffs/`, not /tmp | in use (default) |
| writing-for-agents | mattpocock/skills (MIT) | project | Writing CLAUDE.md, skills and agent briefs | in use (default) |
| retro | mattpocock/skills (MIT) | project | Periodic review of agent runs, improve rules | in use (default) |

## Agent roles for games (`games/.claude/agents/`, folder scope, added 2026-12-11)

Adapted from Donchitos/Claude-Code-Game-Studios (MIT, commit abc0de7; licence kept in `games/.claude/agents/LICENSE-claude-code-game-studios.txt`), rewritten for toddler web games. Engine-specific, multiplayer, economy and director roles from that collection are not used. Which task gets which role: `games/CLAUDE.md`, "Which agent to send".

| Role | For | Status |
|---|---|---|
| game-designer | Rules, core loop, design brief, acceptance criteria | in use |
| level-designer | 100 levels, terrain generation, pacing, variety | in use |
| ux-designer | Flows, every state, feedback, no-reading check | in use |
| ui-programmer | Buttons, overlays, layout on phone/tablet | in use |
| gameplay-programmer | Movement, speed, the vehicle rule, gameplay bugs | in use |
| sound-designer | Voice (edge-tts), CC0 car sounds, mixing | in use |
| qa-tester | Playwright tests, screenshots, bug reports | in use |
| accessibility-specialist | Sound off, colour blindness, mis-taps, flashing | in use |
| performance-analyst | Frame rate, draw calls, load time on phones | in use |
