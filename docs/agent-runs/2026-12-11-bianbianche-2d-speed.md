# 2026-12-11 · 变变车 2D: slower, parent speed setting, per-vehicle speeds

**TLDR**
- What changed: 变变车 2D drives about 40% slower by default (base 15 → 9 units/s). The parent settings have a new 车速 row (很慢 / 慢 / 中 / 快, default 慢, saved, applies at once). Each vehicle has its own speed: the bike is slowest, the racing car and plane fastest. The 3D game is untouched.
- Tests: the new `tspeed.js` FAILS on the old build and PASSES on the new one. tlv (levels 1, 14, 16, 100 on 3 devices), tnever, tmtn, tend, tclip (0 speechSynthesis calls) and tsfx all PASS. The plane clears all 72 mountains of the 100 levels at 很慢, 慢 and 快.
- Check on a phone: does 慢 feel right for the child, and is the bike (about 5 units/s) too slow on long bridges? Listen too: is the engine sound at 慢 now a little lower and quieter than before? That is intended.

Requests (parent, via the coordinator): "速度慢一点 太快了", "可以调速吗 我自己调", "比如自行车的速度很慢".

## Old → new values (`games/bianbianche-2d/index.html`)

| What | Old | New |
|---|---|---|
| `FAST` base speed (units/s) | 15 | 9 (at 慢) |
| Racing car on the road | ×1.25 → 18.75 | `RACE_ROAD` ×1.3 → 11.7 at 慢 |
| Other vehicles | all ×1 → 15 | `VSPEED`: plane 1.2 (10.8), boat 0.85 (7.65), big-wheel truck 0.75 (6.75), monster truck 0.7 (6.3), bike 0.55 (4.95) |
| Friend car | 0.82 × FAST | 0.82 × the same formula (same table, same setting) |
| Parent 车速 (`settings.speed`) | none | `SPEEDS` 很慢 0.6 / 慢 1 (default) / 中 1.3 / 快 1.67 (≈ old 15); saved in `bianbianche2d-v1`; old saves without the key get 慢 |
| Stop deceleration before an edge | 24 | `BRAKE` 14 × setting |
| Coast after the finish | 8 | `COAST` 5 × setting |
| Engine pitch | `min(1, speed / 15)` | `min(1, speed / (FAST × 1.67))` = the same mapping of real speed, so 慢 sounds slower |
| Plane climb | eases at `dt × 4` | eases at `max(dt × 4, speed × dt × 0.4)`: it also climbs per distance travelled, needed at 快 (plane 18 units/s) |

Top speed = `FAST × settings.speed × vfac(vehicle, ground)`. Speed changes ease in through `advance()`'s existing smoothing (`dt × 4`). Stops can't overshoot: `advance()` clamps `d` at `next.d0 − EDGE`.

Settings UI: a 4-button row (`#speedSeg`, chevron icons with 1–4 arrows plus labels), between 小伙伴一起开 and 玩够了提醒. The game is paused while settings are open, and the new speed applies when they close, without restarting the level.

## Tests (run from `games/bianbianche-2d/tests/`)

| Test | Result |
|---|---|
| `tspeed.js` (new) on the old build (`git show HEAD:…/index.html`) | **FAIL** (as required): default 17.6 units/s, no 车速 setting (stays at 18.7), every vehicle 14.9 so the order check fails |
| `tspeed.js` on the new build | PASS: default 11.7; 很慢 7.0 / 慢 11.7 / 中 15.2 / 快 19.5; saved; live 慢→快 11.6 → 19.3 with no restart; race 11.6 > plane 10.7 > boat 7.6 > truck 6.7 > monster 6.3 > bike 4.9 |
| `tlv.js 1,14,16,100` ×3 devices | PASS. Levels took 19 / 50 / 37 / 75 s (before the per-vehicle change: 19 / 35 / 39 / 63 s). The 150 s limit was enough, so no limit was changed |
| `tnever.js` | PASS (stops at d=42.4, river edge at 45) |
| `tmtn.js` | PASS (stays at the foot, plane over the peak on 3 devices) |
| `tend.js` | PASS |
| `tclip.js` | PASS, 0 speechSynthesis calls |
| `tsfx.js` | PASS |

The plane-clearance check is a scratch script, not committed. It flies the plane over every mountain of all 100 levels with Playwright's fake clock and measures the gap between the plane's underside and the highest ground under its 4.2-unit body:

| Setting | Mountains | Lowest gap |
|---|---|---|
| 很慢 0.6 | 72/72 clear | 1.32 |
| 慢 1 | 72/72 clear | 1.19 |
| 快 1.67 | 72/72 clear | 0.85 (level 41, a cliff at the mountain's foot) |
| old build (plane 15) | 72/72 clear | 0.85 (same spot) |

Before the distance-aware climb was added, 快 gave −0.29 at that cliff on level 41.

## Screenshots

These are small copies in `2026-12-11-bianbianche-2d-speed/`: the settings panel on phone landscape (scrolled to 车速), phone portrait and iPad landscape, and the bike on a bridge with the friend's bike behind. The 车速 buttons are 65 px tall, the selected one is dark navy like 玩够了提醒, and nothing overlaps. On phone landscape the panel scrolls, as it already did before.

## Not done / follow-ups
- 3D game unchanged (still 15 units/s, only the racing car ×1.25). Added to `games/BACKLOG.md` as a question for the user.
- No artifact republish from this branch. Publish after the merge.
- Real-device feel check needed (BACKLOG).
