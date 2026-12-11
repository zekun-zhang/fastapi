# games/bianbianche-2d/ (变变车 2D)

Side-scrolling version of 变变车. It has the same 100 levels, the same rule, voice and car sounds as `../bianbianche/` (the 3D game, which stays as it is). It is drawn with plain Canvas 2D in one file, `index.html` (about 2.7 MB, almost all embedded audio). It loads no external scripts; the Google Fonts link is optional. It has its own artifact link (see `games/README.md`).

## Architecture (index.html)

- **Copied from the 3D file; keep it in sync rather than reinventing it:**
  - CSS and DOM: top bar, gear long-press, settings, rest screen, level picker, end screen with the 5 s 下一关 countdown
  - `TERRAIN` and `NEED`, `advance()` (the one rule), hint repeats, `.vbtn.want`
  - audio functions: `say`, `fx`, `honk`, splash, squelch, engine loops, music
  - The `/*LEVELS-START*/…/*LEVELS-END*/` and `/*AUDIO-START*/…/*AUDIO-END*/` blocks are copied by `python3 sync_from_3d.py`, run from this folder. Rerun it after the 3D levels or clips change.
  - To re-embed audio directly, run `python3 embed_audio.py ../../bianbianche-2d/index.html .` from `../bianbianche/audio`.
- **World units:**
  - A course is a list of segments `[type, length]` along distance `d`.
  - The screen maps them with `X(d) = (d - camX) * S` and `Y(h) = gy - h * S`.
  - `placeCamera()` picks the scale `S` so that the ground band, the mountain peak ahead and the flying plane all fit between the top bar and the buttons. The child's vehicle sits at 32% of the width. `D` (visible depth under the ground line) grows near bridges and water.
- **Course generation:**
  - `genCourse(i)` is seeded by `seedOf(n) = n * 7919 + 13` through `rng()`.
  - Per segment it chooses: road hills, dunes, mud puddles, water width/waves/colour/fish, bridge gap/sag/rails, and mountains (6.8–9.8 units tall, 1–3 peaks, snow caps, strata).
  - Per level it chooses: parallax layers, clouds, sun or moon, time of day, weather, and 4–6 decoration kinds from the theme's `DECOR` list plus a guest kind.
  - The same level always looks the same. `tests/tdistinct.js` makes sure different levels look different.
- **Drawing:**
  - `drawSky`, then `drawLayer` (far and mid), then `drawTerrain`, then `drawDecor`, then the vehicles (`drawVehicle`, in the 120x90 icon box), then `drawFront` (water surface, bridge rails), then particles and weather.
  - Vehicle colours match the button icons. The monster icon is brown (#6d4c41), not purple, so it differs from the bike.
- **Thought bubble:** when the vehicle is stopped, a bubble shows the needed vehicle. It moves beside the vehicle when the top bar would cover it.

## Commands

Run from `tests/`. Each test prints `PASS`/`FAIL`. They use Playwright, which is installed globally, and share `lib.js` (devices: phone landscape 844x390, phone portrait 390x844, iPad landscape).

```bash
node tlv.js              # levels 1,14,16,100 to the finish on 3 devices, tapping .vbtn.want
node tnever.js           # never switch: stuck at the river, hint repeats, boat pulses
node tmtn.js             # level 16: stops at the mountain foot, plane flies over the peak
node tend.js             # end screen: big 下一关, countdown, pause in settings, level 100
node tspeed.js           # speeds: default stays slow, 车速 setting works live, bike slowest, racing car fastest
node tclip.js            # recorded voice clips play, 0 speechSynthesis calls
node tsfx.js             # recorded car sounds decode and play, switches work
node tdistinct.js        # 100 levels pairwise distinct + contact sheet (OUT=dir)
node tdistinct.js --same-seed   # must FAIL: proves the test catches identical courses
OUT=<dir> node teval.js  # screenshots for EVAL.md + automatic layout checks
```

## Gotchas

- **Test hooks:** `window.__course`, `__play(i)`, `__warp(d)`, `__state()`, `__view()` (screen rectangles incl. `bubble`), `__preview(i, w, h)`, `__said`, `__sfx`. Keep them when refactoring.
- **Speed differs from the 3D game on purpose** (2026-12-11, the parent found it too fast and wanted each vehicle to differ). Don't copy the 3D values back when syncing `advance()`.
  - A vehicle's top speed is `FAST (9) × settings.speed × vfac(vehicle, ground)`. 3D: 15, and only the racing car differs (×1.25 on the road).
  - `VSPEED` table: racing car 1.3 on the road (`RACE_ROAD`), 1 elsewhere; plane 1.2; boat 0.85; big-wheel truck 0.75; monster truck 0.7; bike 0.55. Keep the order racing car/plane > boat > trucks > bike. The friend car uses the same table at 0.82×.
  - Parent setting 车速 (`#speedSeg` in settings, `settings.speed` in localStorage, `SPEEDS`): 很慢 0.6 / 慢 1 (default, also for saved settings without the key) / 中 1.3 / 快 1.67 (≈ the old speed). It applies live; the game is paused while settings are open.
  - Stop deceleration `BRAKE = 14` and finish coast `COAST = 5` are scaled by the setting. The engine pitch uses the actual speed over `FAST × 1.67`, so a given speed sounds as it did before.
  - `tests/tspeed.js` checks the default (≤ 12.5 units/s), each setting, the live change, and the order of the vehicles.
- **`EDGE = 2.6`:** a blocked vehicle's nose stops just before the obstacle. Tests read `blocked`/`need` from `__state()`.
- **localStorage key** `bianbianche2d-v1` (separate from the 3D game's progress).
- **Never** use `speechSynthesis`. A hook blocks it, and `tclip.js` counts calls.
- **Look at the screenshots** after any layout change (Read the PNGs) and update `tests/EVAL.md`. The automatic checks don't catch ugly but technically visible scenes.
- Chromium runs in this sandbox are sometimes killed from outside (exit 137). Just rerun.
