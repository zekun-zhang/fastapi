# Decisions log

Decisions the user has made. Read this before asking the user anything; never ask again about something listed here. Add new decisions at the top of their section with the date.

## Working style

- 2026-12-10: For any plan the user approves, Claude may commit, merge into `claude/practical-maxwell-905eed`, push and publish without asking again. Stop only if a test fails, a plan assumption is wrong, or something is blocked.
- 2026-12-10: Lighter workflow: one approval per plan, run to the end, new mid-task requests go into `games/BACKLOG.md`, replies end with status rather than questions (see root `CLAUDE.md`).
- 2026-12-10: Always work in a git worktree under `.claude/worktrees/`, branched from HEAD (enforced by a hook).
- 2026-12-10: Treat the games as serious products: design first, multi-agent team (PM, UX, UI, engineers, QA) for real features.
- 2026-12-10: Research it yourself every time, and evaluate the user's files against official recommendations.
- Don't open pull requests unless asked; don't open PRs upstream against `fastapi/fastapi`.

## Games: audio and assets

- 2026-12-10: Chinese voice is now edge-tts `zh-CN-XiaoxiaoNeural` at rate -10% for both games (replaces Kokoro `zf_xiaobei`); `gen_voice.js` uses it by default.
- Never use the browser's machine voice (`speechSynthesis`); recorded clips only (enforced by a hook).
- Kokoro's Chinese voice `zf_xiaobei` sounded strange to the user. Preferred: a natural Chinese voice (edge-tts XiaoxiaoNeural, or Piper/MeloTTS) once its host is allowed; English `af_heart` for English lines.
- 2026-12-10: 变变车 car sounds are in (OpenGameArt CC0, `games/bianbianche/audio/sfx/CREDITS.md`). Horn, bike bell, splash and mud sit under the 音效 switch (on by default); engine loops stay optional under the 发动机声 switch (off by default). No oscillator fallback for car sounds: a missing clip is silent.
- Car sound effects for 变变车 come from OpenGameArt, CC0 only, no login. Don't ask again.
- Prefer real free assets over code-built stand-ins (e.g. Kenney Car Kit / Nature Kit for 3D models).

## Games: design

- 2026-12-10: 变变车 gets a 2D side-scrolling version in games/bianbianche-2d with its own link; the 3D version stays; every course is generated per level and must look different (tdistinct.js)
- 2026-12-10: 变变车 end screen: 下一关 is the big default button with a 5 s countdown that starts the next level by itself; 再开一次 and 选关 are small buttons below. On the last level, 再开一次 is the big button and there is no countdown.

- Big touch targets, no reading required, no ads or links out, voice hints in zh-CN, parent settings behind a 3-second long-press.
- 变变车: a vehicle that can't handle the next stretch stops at its edge until the child switches; 100 levels with varied courses and lengths; only the vehicles a level needs are shown; roads only gently curved.

## Tooling

- 2026-12-10: Use addyosmani/agent-skills (installed at project scope) for spec, design, testing, review and shipping in this repo, instead of the official product-management/design/engineering skills. Game-only skills go in `games/.claude/skills/`. Every new project starts with a skills search before any design or code.
