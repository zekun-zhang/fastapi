# 变变车 3D: each vehicle has its own speed (2026-12-11)

**TLDR**
- What changed: in `games/bianbianche/index.html` every vehicle now drives at its own speed. The bike is slowest, the racing car and the plane are fastest. The friend car uses the same table, and the engine pitch follows the actual speed.
- Tests: the new `tspeed.js` FAILS on the old build and PASSES on the new one. The new `tsim.js` (all 100 levels, no browser) passes. tlv, t3d never/follow, tmtn, tend, tclip, tsfx and tmusic all pass. No test time limits had to be raised.
- Check on a phone: the speed difference should be easy to see (bike on a bridge clearly slow, racing car on the road clearly fast). With 发动机声 on, the engine should sound lower on the slow vehicles. Also check that a child who stays on the bike after a bridge isn't bothered by the slow ride down the road.

The user's request: "每一个vehicle都应该有速度 比如自行车的速度很慢" (every vehicle should have its own speed, e.g. the bike is slow). The values match the ones the 2D game is getting.

## Speed table

Each value is a share of `FAST` = 15 world units/s (`VSPEED`, `vSpeed()` in `index.html`).

| vehicle | share | its ground | units/s (measured by tspeed.js) |
| --- | --- | --- | --- |
| 赛车 race | 1.3 on road, 1.0 elsewhere | road | 19.5 |
| 飞机 plane | 1.2 | mountain | 18.0 |
| 小船 boat | 0.85 | water | 12.7 |
| 大轮车 truck | 0.75 | sand | 11.2 |
| 怪兽卡车 monster | 0.7 | mud | 10.5 |
| 自行车 bike | 0.55 | bridge | 8.3 |

Each share applies wherever that vehicle drives. Only the racing car changes with the ground.

## Old → new

| | old | new |
| --- | --- | --- |
| Cruising speed | 15 for everything; racing car ×1.25 on the road (18.75) | Table above. Speed changes ease in through the existing smoothing in `advance()` (×4/s), never jump |
| Friend car | `FAST × .82`, racing car ×1.25 on the road | `FAST × .82 ×` the same table |
| Engine pitch / volume | `speed / FAST`, capped at 1 (so race and plane sounded the same) | `speed / TOP`, where `TOP` = `FAST × 1.3`: idle when stopped, highest on the racing car on the road |
| Particles (road dust, sand, mud, boat wake) | fixed rate per second | rate × `speed / FAST`, so trails are thinner behind slow vehicles (bubbles under a wrong vehicle stay as before) |
| Stopping at an obstacle | eased stop `√(2·24·gap)`, clamped to `next.d0 − EDGE` | unchanged; it doesn't depend on speed, so every vehicle still stops before the edge |
| Plane over a mountain | height `mtnH(d) + 1.9` | unchanged: it already depends on distance, not time, so it clears every peak at any speed |
| Camera | lerps ×4/s toward a point 10.5 units behind | unchanged. It trails ~2 units closer on the bike and ~1 unit farther on the plane; it looked fine in the screenshots |
| Level length | simulated mean 39 s, max 62 s | simulated mean 46 s, max 73 s (levels 85, 53, 82) |

## Tests (run from `games/bianbianche/tests/`)

New:
- `tspeed.js`: plays levels 43 and 47, samples the progress dot each frame on the game's own clock, converts it to world units with the page's own `makeCourse`, and takes the median speed on each stretch, counting only the vehicle made for that ground.
- `tsim.js`: no browser. Takes the game's own `TERRAIN`/speed/`makeCourse`/`LEVELS`/mountain/`advance` code out of `index.html` and drives all 100 levels at 60 fps for the child and the friend car.

```
$ node tspeed.js            # new build
level 43: finished true | road/race 19.4, mountain/plane 18.0, road/race 19.4, water/boat 12.7, road/race 19.5, bridge/bike 8.2, sand/truck 11.2
level 47: finished true | road/race 19.5, mountain/plane 18.0, road/race 19.5, mud/monster 10.5, bridge/bike 8.3, water/boat 12.7, road/race 19.5
cruising speed (units/s): race 19.5, plane 18.0, boat 12.7, bike 8.3, truck 11.2, monster 10.5
PASS  bike (8.3) is slower than truck (11.2)
PASS  bike (8.3) is slower than monster (10.5)
PASS  truck (11.2) is slower than boat (12.7)
PASS  monster (10.5) is slower than boat (12.7)
PASS  boat (12.7) is slower than race (19.5)
PASS  boat (12.7) is slower than plane (18.0)
PASS

$ node tspeed.js old-index.html     # git show HEAD:games/bianbianche/index.html
cruising speed (units/s): race 18.7, plane 15.0, boat 15.0, bike 15.0, truck 15.0, monster 15.0
FAIL  bike (15.0) is slower than truck (15.0)
FAIL  bike (15.0) is slower than monster (15.0)
FAIL  truck (15.0) is slower than boat (15.0)
FAIL  monster (15.0) is slower than boat (15.0)
PASS  boat (15.0) is slower than race (18.7)
FAIL  boat (15.0) is slower than plane (15.0)
FAIL

$ node tsim.js
PASS  every stop ends before the obstacle edge (0 frames past it)
PASS  plane clears the mountain under it in all 59 mountain levels: lowest gap 0.95
PASS  plane is above every peak (MTN_H 24): lowest margin 1.75
PASS  all 100 levels finish; time per level (simulated, 0.5 s to switch) min 11 s, max 73 s, mean 46 s
  slowest levels: 85 (73 s), 53 (72 s), 82 (72 s)
PASS
```

Existing suite on the new build:
- `tlv.js` levels 1, 14, 100, 85, 53 (the slowest): all finished (14 s, 33 s, 52 s, 74 s, 74 s), no errors. They stay well inside the 120 s limit, so no time limits were raised.
- `t3d.js follow`: iPad and phone finish in 14 s and 13 s. `t3d.js never`: stuck at the first gate on both.
- `tmtn.js`: PASS (mountain fills 23% of the upper view, truck stays at its foot for 6 s, the plane flies on, level finishes).
- `tend.js` PASS, `tclip.js` PASS (0 machine-voice fallbacks), `tsfx.js` PASS, `tmusic.js` music plays and toggles off, no errors.

Screenshots checked by eye: the bike on the level 6 bridge on an iPhone 13 (portrait), and the plane going up and over the level 16 mountain on an iPad (landscape). Nothing was clipped or broken.

## Open points

- A child who stays on the bike, truck or monster truck after its stretch now drives the next road slowly, and nothing suggests switching back to the racing car (added to `games/BACKLOG.md`, 变变车 item 8).
- Real-device checks: how visible the speed difference is, engine pitch with 发动机声 on, and frame rate on the child's tablet.
