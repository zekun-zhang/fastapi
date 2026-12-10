# EVAL.md template

Copy into `games/<game>/tests/EVAL.md` and adapt. Keep criterion IDs stable once a game has runs in its history: the history compares runs by ID, so renumbering makes old failures look "fixed". Retire a criterion by marking it `(retired <date>)` instead of deleting it; add new ones with new IDs.

```markdown
# <Game> eval rubric

Who it's for: a 3-year-old who can't read, on a phone (landscape or portrait) or a tablet, with a parent nearby.
Screenshots: `node tshots.js <outdir>` → `<device>-<moment>.png`, devices phone-land, phone-port, ipad-land.

## Moments
| moment | what's on screen |
|---|---|
| start | first seconds of level 1 |
| ... | ... |

## Criteria (yes = PASS)
Shared (every game):
- S1 The child's own vehicle/character is fully visible: not cut off by the screen edge and not covered by buttons or overlays. (applies: all gameplay moments)
- S2 Every tappable control is big enough for a small finger (at least about the size of a thumbnail on the device) and none overlap each other. (applies: all)
- S3 Nothing the child needs depends on reading: the meaning comes from pictures, colour, motion or voice. (applies: all)
- S4 The thing the child should tap next stands out from everything else (glow, pulse, size), and only one thing stands out. (applies: moments where the child must act)
- S5 No broken rendering: no blank areas, missing textures, black screen, stretched images, text overflowing its box. (applies: all)

Game-specific:
- G1 ...

## Measured instead of judged
- <criterion> — measured by <test> (<what it computes>)

## Calibration
Verdicts from the user on real screenshots. Graders use these as anchors.
| date | screenshot | criterion | user | grader | note |
|---|---|---|---|---|---|
```
