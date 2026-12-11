# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

This is a fork of FastAPI (`zekun-zhang/fastapi`). The Python package lives in `fastapi/`; the unrelated `games/` folder holds two standalone toddler web games (see `games/CLAUDE.md`).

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

Two standalone toddler web games, unrelated to FastAPI. Their rules live in `games/CLAUDE.md` and each game's own `CLAUDE.md`, which load when you work there.

## Skills used in this project

The full list, with status and reasons, is in `SKILLS.md` (repo) and each game's `SKILLS.md`; keep them current when skills change.

Installed at project scope in `.claude/settings.json`: **addyosmani/agent-skills** (plugin `agent-skills@addy-agent-skills`, MIT). Use it in this repo instead of the overlapping official `product-management`/`design`/`engineering` skills, which stay installed for other projects:

| job | skill |
|---|---|
| spec before code (games: one numbered `SPEC.md` per game) | `spec-driven-development` (`interview-me`, `idea-refine` to pin down intent) |
| system design, decisions, doc drift | `documentation-and-adrs`, `api-and-interface-design` |
| UI and layouts on phone/tablet | `frontend-ui-engineering` |
| accessibility (UX) | `accessibility-engineering`, agent `accessibility-auditor` |
| quality bar agents may not lower | `constraint-driven-development` |
| plan and build in small steps | `planning-and-task-breakdown`, `incremental-implementation` |
| tests first, real-browser checks | `test-driven-development`, `browser-testing-with-devtools`, agent `test-engineer` |
| review before merge | `code-review-and-quality`, `doubt-driven-development` |
| performance, CI, launch | `performance-optimization`, `ci-cd-and-automation`, `shipping-and-launch` |

Game-only skills live in `games/.claude/skills/`, so they show up only when working under `games/`.

## Gotchas

- `scripts/test.sh` always runs the whole suite; pass a test path to `pytest` directly for one test (see Commands).
- Editing `README.md`, non-English docs or `release-notes.md` by hand is undone or rejected by hooks and actions (see above).
- Repo hooks in `.claude/settings.json` block edits in the main checkout (use a worktree) and block `speechSynthesis` in `games/`.
- This repo is a fork: push only to the session's assigned branch, never open PRs upstream unasked.

## Workflow the user expects

The aim is visible progress on the product with as few stalls as possible. Product work comes first; change the process only when something actually broke.

### Before work

- **Research it yourself, every time.** Before recommending a tool, source or approach, or saying something can't be done, search the web and skill registries and check what's reachable from here. Compare the user's files and work against official recommendations and say what to improve.
- **Read `docs/decisions.md` first.** Never ask a question already answered there. Log every new decision in it.
- **One goal per session.** Work from the repo files (CLAUDE.md, `games/BACKLOG.md`, `docs/decisions.md`), not from long chat history.

### Per release (anything bigger than a one-step change)

1. **Plan, one approval.** Research, a gap check against the standard, then a short plan: goal, what changes, acceptance criteria, how it's tested, out of scope, and the next 3 gaps. The user approves once.
2. **Run it to the end without stopping**, in a worktree under `.claude/worktrees/` branched from HEAD:
   - Assign agents yourself from the task → role table in `games/CLAUDE.md` ("Which agent to send"): one agent for a small change; for a feature, design → UX → code → QA, each in its own worktree with a brief (what to change, docs and skills to use, how to test, what counts as done, leave a run record). For FastAPI work, use the agent-skills roles (code-reviewer, test-engineer, …).
   - Every bug fix gets a test that fails on the old build and passes on the new one.
3. **Finish without asking.** For an approved plan, commit, merge into the session branch, push, and publish the artifact. Stop only if a test fails, a plan assumption turns out wrong, or something is blocked.
4. **Report status, not questions:** what changed, how it was verified, what the user should check on a real device or by ear, and the next 3 recommendations (also added to `games/BACKLOG.md`).

One-step changes (a typo, one setting, one line) are done directly in a worktree, committed and reported.

### During work

- **New requests mid-task go into `games/BACKLOG.md`** and are picked up next, unless the user says "now". Answer quick questions inline without dropping the current task.
- **End replies with a question only when it's genuinely the user's call** (what the product should be). Otherwise end with status.
- **Blocked host:** say once which host and how to allow it, log it in the backlog, keep doing the rest.
- **Long sessions:** when a goal is done, suggest starting a fresh session for the next one.
