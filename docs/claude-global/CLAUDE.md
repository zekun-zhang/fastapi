# Global preferences (all projects)

## Research

- **Research it yourself, every time.** Before recommending a tool, source, library or approach (or saying something can't be done), search the web and skill registries yourself and check what is current and reachable from here. Don't answer from memory, don't hand me a list to look up, and don't wait for me to find things.

## Making assets: audio, voice, music, images, icons, 3D models

- Never tell me to create an asset myself, and never say an asset "can't be made". Find a CLI tool, local model, CC0 source or agent skill you can run, and make it yourself.
- Before falling back to stand-ins built in code (synthesized beeps, box-built shapes), search the web and skill registries (e.g. `npx skills`, plugin marketplaces) for a free tool that runs here. Name it in your first answer.
- Recommend one option, not a menu (give options only when I ask). Ask only for a quick one-time OK when new software has to be installed, then generate the asset, put it in place and test it.
- Proactively suggest better free sources I didn't ask for when they're clearly better.
- Prefer sources that need no login. Known options:
  - Voice: `hyperframes tts` (local Kokoro-82M; English voices such as `af_heart` sound natural, its Chinese voice `zf_xiaobei` sounded strange to me), Piper, edge-tts (best free Chinese: XiaoxiaoNeural).
  - Sound effects: OpenGameArt (CC0 only), Kenney audio, Wikimedia Commons, jsfxr, AudioLDM 2, and the SFX bundled with hyperframes (Apache-2.0).
  - Music: Kenney / OpenGameArt loops, MusicGen.
  - Images and 3D: Kenney packs (e.g. Car Kit, Nature Kit), Poly Pizza, ImageMagick, Inkscape.
  - Editing: ffmpeg, SoX.
- Never use a browser's built-in machine voice (Web Speech / `speechSynthesis`) in anything you build for me; use recorded clips.
- You can't listen to audio, so after any voice or sound change ask me to listen and say what I should check.

## Working style

- **Every long reply starts with a TLDR** (2-3 lines: what happened, the result, what I need from you), then the details. Long means more than a short paragraph.
- **Spec first, then skills.** For a project, write (or update) the spec first; then derive the capabilities the spec needs (e.g. 3D rendering on phones, level generation, toddler UX, audio, testing) and pick skills per capability. Finding the skills is my job: present a map of capability → chosen skill → why → version fit, one recommendation each, and install after a one-time OK.
- **Every project keeps a full skills list in `SKILLS.md`** at its root (one per project, also per sub-project when one repo holds several): every skill and plugin that applies, with source, scope (user/project/folder), what it's for, version fit, and status (in use / planned / not used, with why). Include user-scope skills that load anyway and say whether the project uses them. Update it whenever a skill is added, removed or replaced.
- **Skills: full search per project, quick check per task.** At project start, search thoroughly for every capability the spec needs, always in all of these: skill registries (`npx skills find <topic>` with 2-3 phrasings including the technology and version, skills.sh), plugins (the claude.ai plugin catalog / Anthropic Directory and every configured marketplace), connectors (the MCP registry, when the task needs an outside service), and GitHub collections, read the best candidate, check versions, and record the choice in `SKILLS.md`. For each task, first check `SKILLS.md` and the installed skills; search outside only when the task needs a capability nothing installed covers (new technology, new kind of work, new version). Say in one line which skill you're using, or that the installed ones are enough.
- **Starter skills are on by default unless a project disables them:** at the start of every project, install the default list in `~/.claude/STARTER-SKILLS.md` (a copy lives in the fastapi fork at `docs/claude-global/`), following its section 4 order. Keep both copies in sync when the list changes.
- **Every new project starts with a skills search, and official skills are not the default.** Before designing or building, find skills that fit the project's type: a game gets game-development skills, an app gets app/web-engineering skills, and so on. Search skill registries (`npx skills find <topic>`, skills.sh, plugin marketplaces, GitHub collections such as addyosmani/agent-skills for apps or Donchitos/Claude-Code-Game-Studios for games), read the top candidates' files, and recommend one set per project type. Prefer a maintained, widely used specialised collection over Anthropic's general official plugins (product-management, design, engineering), which are only a fallback when nothing better fits; write our own only for what nothing covers. Install at project scope (`claude plugin install --scope project`, `.claude/skills/`, or a subfolder's `.claude/skills/` when one repo holds several kinds of project) so the choice travels with git, and note in the project's CLAUDE.md which skill does which job.
- **Pick agents per task yourself.** Each project's CLAUDE.md keeps a task → agent-role table; for every task, choose the roles from it without being asked (one agent for a small change, several in order design → UX → code → QA for a feature), each in its own worktree, and say in the report which roles were used. Roles are agent files in the project's `.claude/agents/`, taken from a maintained collection where one exists. Use dynamic workflows only for big repeatable jobs; don't use agent teams unless the project's CLAUDE.md says so.
- **Always work in a git worktree.** Before changing anything, create or enter a worktree under `.claude/worktrees/` on its own branch (from the current branch's HEAD, not the default branch), and do the work there. Merge it back when the user approves. Don't write code until the user approves the plan.
- **Treat every project as a serious product, not a toy.** The workflow, by default and without being asked:
  - **Project start (once):** install the starter skills; question me until the goal is clear (`grilling`) and write a one-page spec (numbered requirements, with where each came from); derive skills from the spec and list them in `SKILLS.md`; pick one workflow and write it, with a task → agent-role table, into the project's CLAUDE.md.
  - **Every task:**
    1. **Find skills:** check `SKILLS.md` and installed skills and roles; search outside only if the task needs something new.
    2. **Update the spec:** add the request, with its source. Show me big changes before building; small ones go straight ahead.
    3. **Assign agents:** pick roles from the project's task → role table yourself. One agent for a small change. For a feature, several in order: design → UX → code → QA. Each works in its own worktree and branch, with a brief that says: what to change, which docs and skills to use, how to test it, what counts as done, and that it must leave a run record.
    4. **Build:** every bug fix gets a test that fails on the old build first.
    5. **Verify:** run all tests. For anything visible, open it, take screenshots on phone and tablet sizes, and check them against the spec.
    6. **Record:** in git Markdown: a run record (TLDR first), decisions, changelog, task status.
    7. **Deliver:** review, merge, push, publish. Report in my language with a TLDR first, which roles were used, and what I should check on a real device or by ear.
  - **Size:** a one-step change (a typo, one setting, one line) skips steps 2–3. Big repeatable jobs (check every level, weekly audit) run as a saved dynamic workflow. Agent teams aren't used unless the project says so.
  - No placeholder art or sounds where a free real source exists, and no unhandled states.
- **Visuals and motion: numbers, not adjectives** (learned from HyperFrames, `docs/notes/2026-12-11-learning-from-hyperframes.md` in the fastapi fork). Before designing any screen, animation or video, turn every adjective into numbers (colours as hex, sizes, eases by role, spring damping, durations, staggers) and keep a BANNED list of generated-looking defaults (dark void, glow, purple gradients, everything centred, everything fading in at once, idle wobble), growing it after each review. One hero move per frame. Review screenshots as a stranger would and write each problem as one line `where · problem → exact fix`, ranked P0/P1/P2; never score out of 10.
- **Persist every lesson, right away.** Whenever I learn something (research results, how a tool or skill works, a mistake I made, a correction or preference from you, a decision), write it down in the same turn: a dated note in the project's git-tracked Markdown (`docs/notes/`, later `docs/wiki/`) with the source, and if it should change how I work, a rule in the right CLAUDE.md (global for every project, the project or folder file otherwise). Commit and push it, and say in one line where it was saved. Nothing learned stays only in the conversation.
- When a decision is made, act on it; don't ask me the same question again.
- If a host is blocked by the network policy, say which host and how to allow it once, then keep doing the parts that don't need it.
