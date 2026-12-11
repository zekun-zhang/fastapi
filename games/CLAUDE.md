# games/

Standalone single-file HTML games for a 3-year-old, unrelated to FastAPI and not part of the Python package or its test suite. They're also published as claude.ai artifacts (links in `games/README.md`).

Each game has its own `CLAUDE.md` with its architecture, test commands and gotchas: `xiaoxiao-gongdi/` (小小工地, SVG construction game), `bianbianche/` (变变车, three.js driving game) and `bianbianche-2d/` (变变车 side-scrolling Canvas 2D version, same levels and audio). This file holds what applies to all of them.

## Product constraints (set by the user)

- Big touch targets, no reading required, no ads or links out, voice hints in zh-CN, parent-only settings behind a 3-second long-press.
- Treat both games as real products, not toys: follow the design-first, multi-agent process in the root `CLAUDE.md`. The UX check always includes "a 3-year-old can use it with no reading".

## Voice and audio

- Never use the browser's machine voice (`speechSynthesis` / Web Speech); a `.claude/hooks` check blocks it. Every spoken line is a recorded clip embedded as base64; a line without a clip stays silent.
- Each game's `audio/` folder has `gen_voice.js` and `embed_audio.py`; rerun both after any text change. English clips go in `audio/voice-en/` (`embed_audio.py <game> <adir> voice-en`).
- Chinese clips are edge-tts `zh-CN-XiaoxiaoNeural` at rate -10% (since 2026-12-10; needs `speech.platform.bing.com`, reachable here). `gen_voice.js` uses edge-tts by default (`EDGE_TTS=<path>`, `FORCE=1` to remake every clip; setup in `bianbianche/audio/README.md`); `VOICE_ENGINE=kokoro` keeps the old Kokoro `zf_xiaobei` path, which the user found strange. English `af_heart` clips are only partly generated. You can't listen, so ask the user to listen after any voice change.
- Music is synthesized with Web Audio. 变变车 car sounds (horn, engines, bell, splash, mud) are CC0 recordings from OpenGameArt (`bianbianche/audio/sfx/CREDITS.md`); source decided: OpenGameArt, CC0 only, no login; don't ask again. `opengameart.org` is reachable. `kenney.nl` answers 403 to scripted requests (the site, not the proxy); fetch Kenney packs from itch.io or OpenGameArt.

## Assets

- When an asset is needed (voice, sound, music, image, icon, 3D model), name a free tool or CC0 source that can make or fetch it now, recommend one, and do it. Never say it can't be made or ask the user to make it. Ask only for a one-time OK when installing new software.
- Search for a local tool or skill before falling back to code-synthesized stand-ins (that's how `hyperframes` was missed). Suggest clearly better free sources unasked, e.g. Kenney's Car Kit instead of box-built vehicles.
- Known no-login options: voice `hyperframes tts` (Kokoro), Piper, edge-tts; SFX OpenGameArt (CC0), Kenney audio, Wikimedia Commons, jsfxr, AudioLDM 2, hyperframes' bundled SFX (Apache-2.0); music Kenney/OpenGameArt loops, MusicGen; images/3D Kenney packs, Poly Pizza, ImageMagick, Inkscape; editing ffmpeg/SoX.

## Tests

- Playwright scripts (`node <script>.js`, run from each game's `tests/` folder) print `PASS`/`FAIL`; per-game commands are in each game's `CLAUDE.md`.
- When fixing a bug, confirm the new test fails on the old build before trusting a pass.
- Before reporting a game change, publish the artifact and list what still needs a check on a real phone or tablet.

## Look and motion

Follow `docs/notes/2026-12-11-learning-from-hyperframes.md` until `games/design-system.md` exists: every look and motion choice is a number (eases by role: arrive `expo.out`/`power4.out`, move `power2.inOut`, leave `power3.in` at 50-60% of the entrance; springs 0.45-0.6 damping on position and scale, never on opacity or colour; entrances 0.4-0.8 s), one hero move at a time, no idle wobble, and these are banned: screen shake, flashing, sudden loud sounds, glow, dark empty backgrounds. Visual reviews list problems as P0/P1/P2 lines, never a score.

## Which agent to send (task → role)

Pick agents yourself for every task; the user doesn't name them. A small change gets one agent; a bigger feature gets several, in order: design → UX → code → QA. Each agent works in its own worktree; you review, merge, publish and report. In the report, say which roles you used.

| Task | Roles |
|---|---|
| Speed, rules, gameplay bug | gameplay-programmer → qa-tester |
| Visuals, buttons, layout | ui-programmer → qa-tester |
| New feature | game-designer → ux-designer → gameplay-programmer → qa-tester |
| Levels, terrain generation | level-designer → qa-tester |
| Voice, sound effects, music | sound-designer |
| Lag, phone/tablet performance | performance-analyst → gameplay-programmer |
| Sound off, colour blindness, mis-taps | accessibility-specialist |
| Before merging | code-reviewer (agent-skills) |

Role files live in `games/.claude/agents/` (9 roles adapted from Claude-Code-Game-Studios, MIT). If no role fits, look for an existing one (Game Studios, agent-skills, `npx skills find`) before writing a new one, and list it in `SKILLS.md`. Use a dynamic workflow only for big repeatable jobs (checking all 100 levels, the weekly audit); agent teams are not used (experimental, no per-teammate worktree, and each game is one file).

## Rules for every agent

Every role file points here. An agent working on a game:
1. Works in its own worktree and branch (the role files set `isolation: worktree`).
2. Reads `games/CLAUDE.md`, the game's `CLAUDE.md` and its design brief first.
3. Gives every bug fix a test that fails on the old build and passes on the new one, and runs the game's full test list before reporting.
4. After any visible change, takes phone-landscape, phone-portrait and iPad screenshots, looks at them, and says what it checked.
5. Writes a run record `docs/agent-runs/<date>-<game>-<topic>.md` that starts with a **TLDR** (what changed, test results, what the user should check on a phone or by ear), then the details.
6. Commits on its own branch with the session's commit trailer; never pushes or merges (the lead reviews, merges and publishes).
7. Reports back with a TLDR, each test's PASS/FAIL, the branch and commit.
