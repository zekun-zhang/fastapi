# Skills: 变变车 (3D)

Every skill this game uses, chosen from its spec (`design/game-brief.md`). Repo-wide skills are in `/SKILLS.md`. Game skills install to `games/.claude/skills/` so they load only under `games/`. Update this file whenever a skill is added, removed or replaced. Last checked 2026-12-10.

Status: **in use** · **planned** (chosen, not installed yet) · **later** (blocked on something) · **not used** (with why).

## Chosen for this game

| Need (brief) | Skill | Source / licence | Version fit | Status |
|---|---|---|---|---|
| Brief, stories, closing a story against its acceptance criteria, change log (all features) | `reverse-document`, `create-stories`, `story-done`, `write-changelog` | Donchitos/Claude-Code-Game-Studios, MIT | engine-neutral; paths remapped from repo root to `games/<game>/` | planned |
| Browser playthroughs with screenshot evidence (all features) | `test-playable-web-games` | mengto/skills, MIT | version-neutral; runs on our Playwright tests | planned |
| Tap and switch feedback, help when stuck (F4, F10) | `game-feel` | gamedev-skills/awesome-gamedev-agent-skills, Apache-2.0 | ideas only: examples are Godot | planned |
| Layout, safe areas, touch-size minimums (F2, F6, F8) | `game-ui-ux` | awesome-gamedev-agent-skills, Apache-2.0 | ideas only: examples are Godot | planned |
| 100 levels, pacing, no repeats (F5) | `level-design`, `procedural-gen` | awesome-gamedev-agent-skills, Apache-2.0 | ideas only; seed sweep ported to JS | planned |
| Picture signs and icons (F11) | `create-game-assets` | awesome-gamedev-agent-skills, Apache-2.0 | check which free generators it uses before use | planned |
| Voice, effects, music, mobile audio unlock (F4, F9) | `build-game-audio-feedback` | mengto/skills, MIT | version-neutral | planned |
| Smooth 3D on phones (F5, F7) | `build-mobile-threejs-games`, `optimize-threejs-games` | mengto/skills, MIT | version-neutral | planned |
| Writing three.js code | `threejs-*` (fundamentals, performance, geometry, materials, lighting, textures, loaders, animation) | cloudai-x/threejs-skills, MIT | targets r186; the game is on r128 | later: after the r186 upgrade (build order step 4) |

## Considered, not used

| Skill | Why not |
|---|---|
| Kids / toddler UX skills | none found (only children's-book writers); toddler rules live in `design/game-brief.md` |
| `game-design-document` (ityes22) | 40–80 page Word/PDF GDD with monetisation and pitch decks; too heavy, wrong format |
| Game Studios full studio (49 agents, `full`/`standard` rigor) | its own test: 30 docs before code produced the lowest-ranked game; we use the light path |
| awesome-gamedev Godot/Unity/Unreal/Roblox skills | wrong engine |
| `browser-testing-with-devtools` (agent-skills) | needs the Chrome DevTools MCP; we test with Playwright |
| `develop-web-game` (openai/skills) | built for OpenAI tooling |
| official `design:*` skills | fallback only; game skills above cover these jobs |
