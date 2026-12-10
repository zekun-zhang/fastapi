---
name: game-eval
description: Evaluate one of the toddler web games in games/ (变变车 bianbianche, 变变车 2D bianbianche-2d, 小小工地 xiaoxiao-gongdi): run its programmatic tests, take screenshots on phone and tablet, grade them by eye against the game's tests/EVAL.md rubric, save the run to the game's eval history and compare with the previous run. Use whenever the user says "跑 eval", "跑一下测试", "检查一下画面", "看看有没有问题", "和上次比", "eval", or asks whether a game change is good enough to ship, even if they don't name this skill. Also use before publishing a game change that touched visuals.
---

# game-eval

An eval tells us, with evidence, whether a game still meets the bar the user set: a 3-year-old who can't read can play it on a phone or tablet. It has two halves. Programs check what can be measured (does the level finish, does a wrong vehicle stay stuck, does the end screen count down). You check what only eyes can judge (is that obviously a river, is the mountain clearly taller than the car, is the needed button obviously highlighted). Every run is kept, so the user can see what got better or worse over time.

The user reads Chinese; write reports and questions to them in Chinese, plainly, without jargon. Files in the repo stay in English except quoted game text.

## 0. Pick the game

The argument or the user's words name the game: `bianbianche` (3D 变变车), `bianbianche-2d` (2D 变变车), `xiaoxiao-gongdi` (小小工地). If unclear and only one game changed recently (`git log -3 --stat -- games/`), use that one; otherwise ask.

Read `games/<game>/CLAUDE.md` (test commands, gotchas) and `games/CLAUDE.md` (product constraints). Work from the game's `tests/` folder.

Then check for `games/<game>/tests/EVAL.md`:
- **Missing, or its "Calibration" section has no user verdicts yet** → go to **Setup** (section 1). Don't grade: a rubric nobody has checked against the user's own eyes isn't trustworthy yet, and a run graded with it would pollute the history.
- **Present and calibrated** → go to **Run** (section 2).

## 1. Setup (first time for a game)

1. Draft `tests/EVAL.md` from `references/rubric-template.md`: keep the shared criteria, add game-specific ones from the game's CLAUDE.md (its rules, its obstacles, its screens). Each criterion must be answerable yes/no from one screenshot by someone who has never seen the game; if a criterion needs a measurement (overlap, size, count), say so and make the script measure it instead.
2. Make sure a screenshot script exists (`tests/tshots.js` for 变变车 is the model): it takes `<outdir>` and an optional page path, covers each key moment from EVAL.md on `phone-land` (iPhone 13 landscape), `phone-port` (iPhone 13) and `ipad-land` (iPad gen 7 landscape), and names files `<device>-<moment>.png`. Reuse the game's existing test setup (routes for cdnjs/fonts, local three.js) rather than inventing a new one. Use `deviceScaleFactor: 1` and one browser context per level; swiftshader WebGL is slow and memory-hungry.
3. Run it once into the scratchpad. Look at every screenshot yourself.
4. Pick 3-5 screenshots that test the trickiest criteria (ideally at least one you think passes and one you think fails). Send them to the user (SendUserFile) and ask, per screenshot, the yes/no questions in plain Chinese. Stop and wait. Say what you would have answered, so the user can see where you disagree.
5. When the user answers, record each verdict in EVAL.md's "Calibration" section (screenshot description, criterion, user's verdict, your verdict). Where you disagreed, rewrite the criterion so the next grader would agree with the user. Commit EVAL.md and the script. Now the game is ready for **Run**.

## 2. Run

1. **Identify the build.** `git rev-parse --short HEAD`, and `git status --short games/<game>` (note uncommitted changes in the report: the run then describes the working tree, not the commit).
2. **Programmatic tests.** Run every test listed in the game's CLAUDE.md, one at a time (they're heavy), with a timeout each. Record the last line (PASS/FAIL) and any error. A test that crashes or times out counts as FAIL with the reason; don't retry more than once.
3. **Screenshots.** `node tshots.js <scratchpad>/game-eval/<run-id>/shots`. If some are missing, note which; grade the rest.
4. **Grade.** Read each screenshot with the Read tool. For each criterion in EVAL.md that applies to that moment, decide PASS or FAIL with one short reason that points at what you see ("car's front half under the 飞机 button"). Grade like a strict reviewer who has to defend each PASS: if you can't tell, it's FAIL with reason "unclear", because a toddler won't squint either. Use the calibration examples in EVAL.md as anchors.
5. **Save the run** with `scripts/save_run.py` (see below). It writes `tests/eval-runs/<run-id>/results.json` and `report.md`, keeps small JPEG copies of the failing screenshots only (full PNGs are gitignored and too big to keep for every run), compares with the previous run, and appends a row to `tests/eval-runs/HISTORY.md`. Never edit or delete an older run: the history is only useful if it's honest.
6. **Report to the user** (format below). Commit the run folder and HISTORY.md if you're inside an approved plan; otherwise leave them for the user's OK.

### Report format (Chinese, short)

```
## 变变车 eval · <run-id>
程序测试：<n>/<m> 通过    看图检查：<n>/<m> 通过
和上次（<prev-run-id>）比：新问题 <k> 个 · 已修好 <k> 个 · 仍未通过 <k> 个

### 新问题
- <criterion>（<device>，<moment>）：<reason>   [screenshot]
### 已修好
- ...
### 仍未通过
- ...
### 需要你在手机上看/听
- 好不好玩、声音、节奏这类，列出这次改动可能影响到的
```
Send the failing screenshots with SendUserFile right after the report.

## Fix only when asked

Report, don't fix. The user decides what matters. If they say "发现问题就修" (or the run is part of an approved plan that says so), fix one failure at a time, each with a test that fails on the old build where one can be written, then rerun the eval and save that as a new run.

## Saving a run: scripts/save_run.py

Write your grades to a JSON file first, then call the script:

```bash
python3 .claude/skills/game-eval/scripts/save_run.py \
  --game bianbianche --grades <scratch>/grades.json --shots <scratch>/shots
```

`grades.json`:
```json
{
  "commit": "1fa8435", "dirty": false, "note": "optional one line",
  "programmatic": [{"test": "tlv.js 1,14", "result": "PASS", "detail": ""}],
  "visual": [{"criterion": "V3", "device": "phone-land", "moment": "stuck-mountain",
              "result": "FAIL", "reason": "mountain is a low brown strip, not taller than the car"}]
}
```
The script prints the comparison with the previous run; put it in your report.

## Why the pieces are split this way

- Measurements beat eyes when both work: a script never gets tired and costs nothing. Move a criterion into a test whenever you find a way to measure it, and mark it "measured by <test>" in EVAL.md.
- Eyes beat nothing for "would a 3-year-old get it": that's what the visual half is for. It's still not the child; always list what only the user and child can judge.
- History turns single verdicts into a trend, and catches the case where a fix for one thing quietly broke another.
