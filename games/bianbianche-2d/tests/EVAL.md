# 变变车 2D: visual eval

`OUT=<dir> node teval.js` saves 11 screenshots per device. The devices are phone landscape 844x390, phone portrait 390x844 and iPad landscape 1080x810. It also runs the automatic checks listed below. A person, or the agent using the Read tool, then looks at every PNG and records a verdict here. Redo this after any change to layout or drawing.

## Rubric

Each screenshot passes only if all of these hold:

1. **Vehicle visible.** The child's vehicle is fully on screen, under the top bar and above the vehicle buttons, never covered.
2. **Obstacle readable.** The obstacle is recognisable without reading: blue waves for water, a plank bridge over a gap, yellow dunes for sand, brown puddles with splats for mud, a tall rocky mountain with snow.
3. **Needed vehicle shown.** When stuck, the needed vehicle's button is clearly highlighted (yellow ring, pulsing), and a thought bubble with its picture shows near the vehicle, not under the top bar.
4. **Tall mountains.** Mountains are clearly taller than the vehicles, at least 2.5x the car (automatic check), with the snowy top in view.
5. **Nothing cut off.** No buttons, title or menu run off the screen, and the page doesn't scroll.
6. **Levels differ.** Start shots of different levels look clearly different. Across all 100 levels this is checked by `tdistinct.js` and its contact sheet.

**Automatic checks** in `teval.js`: rubric 1 (via `__view()` rectangles), the pulsing `.vbtn.want`, the bubble's position, the mountain/car ratio with the peak in view, and the end screen shown with the controls hidden. Last run: 60 `ok`, `PASS`.

## Verdicts (2026-12-10, last run)

| Shot | Phone landscape | Phone portrait | iPad landscape |
| --- | --- | --- | --- |
| menu | PASS (fixed: it used to overflow and scroll the page. The heading and button are now smaller under 520 px height, and the level list scrolls inside itself) | PASS | PASS |
| start-L1 (meadow, river) | PASS | PASS (lots of sky above the ground, see notes) | PASS |
| start-L37 (beach) | PASS | PASS (lots of empty sky) | PASS |
| start-L51 (beach) | PASS (different props from L37: house, umbrella, crabs vs rock and crabs) | PASS (lots of empty sky) | PASS |
| stuck-water (L1) | PASS (blue river with wave crest, boat in bubble, boat button ringed) | PASS | PASS |
| stuck-bridge (L14) | PASS (plank bridge with rails over a canyon with rocks below, bike in bubble) | PASS | PASS |
| stuck-sand (L11) | PASS (yellow dunes with ripples, big-wheel truck in bubble placed beside the car because the title pill was in the way) | PASS | PASS |
| stuck-mud (L14) | PASS (dark brown mud with splats and a puddle, monster truck in bubble) | PASS | PASS |
| stuck-mountain (L16) | PASS (rock wall rises far above the car, snow top in view, plane in bubble) | PASS (mountain 3.8x the car) | PASS |
| plane-over-mountain (L16) | PASS (plane above the snowy peak, under the top bar) | PASS | PASS (friend plane behind) |
| end (L5) | PASS (big 下一关 with countdown ring, small 再开一次/选关, no vehicle buttons) | PASS | PASS |

Result: 33 of 33 pass.

## Fails found and fixed along the way

- **Mountain too small, peak off screen (portrait).** The first peak is now 7–13 units from the foot, and the camera zooms out to fit the peak.
- **Plane hidden under the title pill.** The camera now keeps the plane between the top bar and the buttons.
- **Bridge gap read as solid ground.** It now shows a hazy far canyon wall, a stream and rocks below, and a deeper view.
- **Water hid its riverbed.** The water drawing order was fixed.
- **Mud looked like the ground, and sky showed under mud dips.** Mud got its own colours, and the mid layer now fills to the bottom.
- **Huge sun and clouds in portrait.** Their size is capped.
- **Thought bubble under the title pill (phone landscape).** The bubble moves beside the vehicle; `teval.js` checks this.
- **Bike rider spilled out of the bubble.** Fixed with per-vehicle extents.
- **Menu overflowed in phone landscape.** Fixed with a short-screen media query and a list-only scroll.

## Notes (pass, but worth improving)

- **Portrait phones:** the ground band sits low, with a lot of sky above it. Nothing is hidden, but a taller scene or a bigger vehicle in portrait would use the space better (in `games/BACKLOG.md`).
- **Repeated landmarks:** some levels show the same big landmark (rainbow, lighthouse, balloon) several times along the course.
