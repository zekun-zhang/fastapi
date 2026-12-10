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
