# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

This is a fork of FastAPI (`zekun-zhang/fastapi`). The Python package lives in `fastapi/`; the unrelated `games/` folder holds two standalone toddler web games (see the end of this file).

## Commands

Dependencies are managed with `uv` (Python 3.11 locally, `>=3.10` supported).

```bash
uv sync --extra all                 # install everything, FastAPI in editable mode
bash scripts/test.sh                # full suite: PYTHONPATH=./docs_src pytest -n auto --dist loadgroup tests scripts/tests/
bash scripts/test-cov-html.sh       # same with coverage + HTML report
bash scripts/lint.sh                # mypy fastapi; ruff check fastapi tests docs_src scripts; ruff format --check
bash scripts/format.sh              # ruff --fix + ruff format
python ./scripts/docs.py live       # serve the docs locally on :8008
```

Run a single test (`scripts/test.sh` always runs the whole suite, extra args are appended):

```bash
PYTHONPATH=./docs_src uv run pytest tests/test_tutorial/test_body/test_tutorial001.py -k test_body_float
```

Tests use `inline-snapshot`; update snapshots with `pytest --inline-snapshot=fix`.

Things that make tests/CI fail that are easy to miss:
- CI requires **100% coverage** (`coverage report --fail-under=100`), combined across `fastapi/`, `tests/` and `docs_src/`. New code paths need tests; new `docs_src` examples need a test that imports them.
- Pytest treats **all warnings as errors** (`filterwarnings = ["error"]`), uses `--strict-markers`/`--strict-config`, and has a **20 s per-test timeout**.
- Tests run in parallel with xdist `--dist loadgroup`; tests that touch the working directory use the `workdir_lock` group from `tests/utils.py`.
- mypy runs in `strict` mode with the pydantic plugin; the pre-commit config (`.pre-commit-config.yaml`, run via `prek`) also runs `ty check fastapi`.

## Architecture

FastAPI is a layer over Starlette (routing, ASGI, requests/responses) and Pydantic v2 (validation, JSON Schema).

- **`applications.py` / `routing.py`**: `FastAPI` subclasses `Starlette`; `APIRouter`/`APIRoute`/`APIWebSocketRoute` subclass Starlette's routing classes. When a route is added, `APIRoute` builds a `Dependant` for the endpoint and wraps it in `get_request_handler()`, which per request: parses the body, calls `solve_dependencies`, runs the endpoint (threadpool for sync functions), validates/serializes the return value against `response_model`, and builds the response.
- **`dependencies/utils.py`** is the core of parameter handling. `get_dependant()` inspects the endpoint signature (`analyze_param`) and classifies every parameter as path/query/header/cookie/body/form/file, a sub-dependency (`Depends`/`Security`), or a special type (`Request`, `BackgroundTasks`, …), producing a `Dependant` tree (`dependencies/models.py`). `solve_dependencies()` walks that tree per request, including caching and generator (yield) dependencies.
- **`param_functions.py` / `params.py`**: the public `Query()`, `Body()`, `Depends()`… functions return the `FieldInfo` subclasses in `params.py` that `analyze_param` recognizes.
- **`_compat/`**: the only place that talks to Pydantic internals (`ModelField`, JSON Schema generation, model field caching). Pydantic v1 is no longer supported.
- **`openapi/utils.py`**: `get_openapi()` builds the OpenAPI schema from the same `Dependant`s and `ModelField`s; `openapi/docs.py` serves Swagger UI / ReDoc.
- **`security/`**: security schemes are dependencies (callable classes) that also contribute OpenAPI security definitions.
- **Public API docstrings** are written as `Annotated[..., Doc("...")]` (from `annotated-doc`) on every parameter of `FastAPI`, `APIRouter` and the param functions. That is why `applications.py`, `routing.py` and `param_functions.py` are thousands of lines; the reference docs are rendered from these. Keep the pattern when adding parameters, and use `typing_extensions.deprecated` for deprecations.

## Docs and tests are coupled

- Code shown in the docs is not written in Markdown: `docs/en/docs/**.md` include runnable apps from `docs_src/<topic>/tutorialNNN[_an]_py310.py` (`_an` = the `Annotated` variant).
- Most tests live in `tests/test_tutorial/test_<topic>/test_tutorialNNN.py`. They import the `docs_src` module through a parametrized `client` fixture (`importlib.import_module(f"docs_src.<topic>.{variant}")`) and test it with `TestClient`, usually including an OpenAPI snapshot. Changing behavior usually means updating the `docs_src` example, its test and the English doc together.
- `README.md` is **generated** from `docs/en/docs/index.md` by `scripts/docs.py generate-readme` (a pre-commit hook); edit `index.md`, not the README.
- Only `docs/en/` is written by hand. Other languages are LLM-translated with per-language prompts in `docs/<lang>/llm-prompt.md`; a pre-commit hook (`ensure-non-translated`) rejects edits to non-English copies of pages that must not be translated.
- `docs/en/docs/release-notes.md` is maintained by the `latest-changes` GitHub Action; don't edit it by hand in feature changes.

Upstream contribution policy (`docs/en/docs/contributing.md`): FastAPI maintainers close PRs and comments that look AI-generated with little human effort. Don't open PRs against `fastapi/fastapi` from this fork on the user's behalf without them asking.

## `games/`

Standalone single-file HTML games for a 3-year-old, unrelated to FastAPI and not part of the Python package or its test suite. They're also published as claude.ai artifacts (links in `games/README.md`).

- `games/xiaoxiao-gongdi/index.html` (小小工地): construction levels, garage and parent settings, in SVG + vanilla JS. Every animation and timer is tied to the current round via an `epoch` counter, so leaving or restarting a level silently cancels the old round. New animations must use the file's `tween` / `wait` / `later` helpers, not raw `setTimeout` or `requestAnimationFrame`. `i18n/strings.json` holds reviewed EN/JA/ES strings that aren't wired in yet.
- `games/bianbianche/index.html` (变变车): 3D chase-camera game on three.js r128, loaded from cdnjs. The single rule lives in `advance()`: a vehicle that can't handle the next stretch stops at its edge until the child switches.
- Design constraints the user set: big touch targets, no reading required, no ads or links out, voice hints in zh-CN, and a parent-only settings panel behind a 3-second long-press.
- **Never use the browser's machine voice** (`speechSynthesis` / Web Speech). Every spoken line is a recorded clip made with `hyperframes tts` (Kokoro-82M, voice `zf_xiaobei`), embedded as base64; a line without a clip stays silent. Each game's `audio/` folder has `gen_voice.js` and `embed_audio.py` to regenerate after any text change. Music and the optional engine/horn sounds are still synthesized with Web Audio.
- Tests are Playwright scripts (`node <script>.js`, run from each game's `tests/` folder) that print `PASS`/`FAIL`. The 变变车 tests need a local three.js copy (`npm pack three@0.128.0`, see `games/README.md`), because cdnjs isn't reachable from the sandbox. When fixing a bug, confirm the new test fails on the old build before trusting a pass.

### Working style the user asked for

- **Always work in a git worktree.** Before changing anything, create or enter a worktree under `.claude/worktrees/` on its own branch (from the current branch's HEAD, not the default branch), and do the work there. Merge it back when the user approves. Don't write code until the user approves the plan.
- **Treat the games as serious products, not toys.** For anything bigger than a one-step change (a typo, one setting, one line), by default: (1) write a short system design (goal, parts, data/state such as levels, settings, saved progress and audio, risks, test plan, out of scope) with `engineering:system-design` and get approval before code; (2) plan tasks with dependencies; (3) run a multi-agent team, each engineer in its own worktree: PM (acceptance criteria, scope, roadmap), UX (flow, edge/error states, "a 3-year-old can use it with no reading", accessibility), UI (consistent visuals, phone/tablet layouts, screenshot review), engineers, and a QA/reviewer (tests against acceptance criteria, new tests fail on the old build, code review); (4) verify, then report what still needs a real-device check. No placeholder assets where a free real source exists.

### Assets: lessons the user asked to keep

- **Research it yourself, every time.** Before recommending a tool, source, library or approach (or saying something can't be done), search the web and skill registries yourself and check what is current and reachable from here. Don't answer from memory, don't hand me a list to look up, and don't wait for me to find things.
- When the user asks for any asset (voice, sound effect, music, image, icon, 3D model), first name a free tool or CC0 source that can make or fetch it now, recommend one, and do it. Never say an asset can't be made, never ask the user to create it, and don't wait for them to discover a tool. Give a menu only if asked; ask only for a one-time OK when new software has to be installed.
- Suggest upgrades the user didn't ask for when a free source is clearly better (e.g. Kenney's CC0 Car Kit instead of box-built vehicles).
- Known no-login options: voice: `hyperframes tts` / Kokoro (in use), Piper, edge-tts; sound effects: OpenGameArt (CC0), Kenney audio, Wikimedia Commons, jsfxr, AudioLDM 2, plus the 19 SFX bundled with hyperframes (Apache-2.0); music: Kenney/OpenGameArt loops, MusicGen; images and 3D: Kenney packs, Poly Pizza, ImageMagick, Inkscape; editing: ffmpeg/SoX.
- Before saying a sound, voice or other asset "can't be made" or falling back to code-synthesized stand-ins, search for a local tool or skill that can make it here (that is how `hyperframes` was missed: the user had to find it). Say which tool you'll use in the first answer.
- Voice quality: Kokoro's Chinese voice (`zf_xiaobei`) sounded strange to the user; the games use Kokoro's English voice (`af_heart`) instead. For natural Chinese, edge-tts (XiaoxiaoNeural) needs `speech.platform.bing.com`; Piper/MeloTTS/Kokoro-zh models need `huggingface.co`. Listen-check isn't possible here, so ask the user to listen after any voice change.
- Decided for 变变车: car sound effects (horn, engines, splash, mud, propeller, bike bell) come from OpenGameArt, CC0 only, no login; don't ask again. The sandbox's network policy must allow `opengameart.org` (and `kenney.nl` for models) first.
