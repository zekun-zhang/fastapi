# Starter skills for every new project

The default set for every project: **installed unless the project disables it.** A project opts out by marking the skill `disabled` in its `SKILLS.md` with the reason (and, for a plugin, `"enabledPlugins": {"<plugin>": false}` in `.claude/settings.json`). Install it when a project starts, before its spec is written. After the spec, add the set for the project's type, then search for anything the spec still needs (`find-skills`), and write the project's `SKILLS.md`. Install at project scope so the choice travels with git; pin versions (`skills-lock.json` for `npx skills`, the plugin version for `claude plugin`).

Status: **vetted** (files read, licence checked) · **to vet** (read it before first install).
Last reviewed 2026-12-10.

## 1. Every project

| Skill | Source / licence | For | Status |
|---|---|---|---|
| `find-skills` | vercel-labs/skills, MIT | searching the skills ecosystem the same way every time | vetted |
| `handoff` | mattpocock/skills, MIT | handoff doc for the next session; save it in the repo (`docs/handoffs/`), not `/tmp` | vetted |
| `writing-for-agents` | mattpocock/skills, MIT | writing CLAUDE.md, skills and agent briefs that stay short | vetted |
| `chief-of-staff` | mattpocock/skills, MIT | delegate to subagents; keep a dated wiki (`docs/wiki/`) of decisions and findings | vetted |
| `retro` | mattpocock/skills, MIT | retro on about 1 in 5 agent runs, failures first; improve the setup | vetted |
| `grilling` | mattpocock/skills, MIT | question the user until the spec is clear (before writing it) | vetted |
| `skill-creator` | anthropics, user scope | only when building or testing our own skill | vetted |
| `/deep-research` | built-in Claude Code workflow | research with cross-checked sources | vetted |

## 2. By project type

**Software (apps, APIs, libraries)**

| Skill | Source / licence | For | Status |
|---|---|---|---|
| `agent-skills` plugin (26 skills) | addyosmani/agent-skills, MIT | spec, plan, TDD, review, docs/ADRs, context, CI, shipping | vetted |
| `frontend-design` | anthropics/skills | web UI with a real visual direction | to vet |
| `ui-taste`, `design-mobile-apps` | uizze.sh, designed-by-ai/skills | UI quality, mobile layouts | to vet |
| `agent-browser` | vercel-labs/agent-browser | agent drives a real browser | to vet (overlaps Playwright) |
| Trail of Bits security skills | trailofbits | security review for backends | to vet |

**Web games**

| Skill | Source / licence | For | Status |
|---|---|---|---|
| `reverse-document`, `create-stories`, `story-done`, `write-changelog` (light rigor only) | Donchitos/Claude-Code-Game-Studios, MIT | one-page brief, stories, closing against acceptance criteria, change log | vetted (paths remapped per game) |
| `test-playable-web-games`, `build-game-audio-feedback` | mengto/skills, MIT | browser playthroughs with screenshot evidence; game audio | vetted |
| `game-feel`, `game-ui-ux`, `level-design`, `procedural-gen`, `create-game-assets` | gamedev-skills/awesome-gamedev-agent-skills, Apache-2.0 | juice, HUD/touch layout, pacing, seeded generation, assets (ideas; examples are Godot) | vetted |
| three.js: `build-mobile-threejs-games`, `optimize-threejs-games` | mengto/skills, MIT | 3D on phones | vetted |
| three.js: `threejs-*` | cloudai-x/threejs-skills, MIT | writing three.js code | vetted, **only for three.js r180+** |
| 2D side-scroller: `endless-riding-parallax` | mengto/skills, MIT | parallax layers | vetted |

## 3. Don't install

- Repos borrowing the "superpowers" name (`101-skills/superpowers`, `magentosh/superpowers`): not obra's; unrelated media skills riding the name.
- Skills ranked high on installs alone (e.g. automation of social accounts): installs can be inflated; check author, contents and maintenance.
- obra/superpowers in a project that uses agent-skills or Game Studios: same jobs, two workflows. Keep it for projects without one.
- Anthropic's general `product-management` / `design` / `engineering` plugins as the default: fallback only.

## 4. Start of a project, in order

1. Install section 1 (project scope).
2. `grilling` → write the spec (one-page brief for games, `SPEC.md` for software).
3. Install the section 2 set for the type; read any **to vet** skill first.
4. From the spec, list the capabilities still uncovered; search with `find-skills`; one pick each.
5. Write `SKILLS.md` (every skill: source, scope, purpose, version, status) and the job → skill table in `CLAUDE.md`.
6. Pick one workflow for the project and write it in `CLAUDE.md`; disable plugins that bring a second one.
