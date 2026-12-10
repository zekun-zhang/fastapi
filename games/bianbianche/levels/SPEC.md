# 变变车 level design spec (100 levels)

The game: a 3D chase-camera vehicle game for a **3-year-old**. The vehicle drives forward by itself along a track made of stretches. On each stretch only certain vehicles can move; with the wrong vehicle it stops at the edge until the child taps the right vehicle button:

| ground (`type`) | vehicle that can pass |
|---|---|
| `road` | big-wheel truck or bike (not boat, not plane) |
| `water` (a river) | boat |
| `bridge` (narrow plank bridge over a canyon) | bike |
| `sand` | big-wheel truck |
| `mountain` (a hill cars can't climb) | plane |

Every obstacle forces two switches (in, and back to a road vehicle after) — the parent said switching **should not be too frequent**. So keep obstacle counts modest and give generous road between obstacles.

## Output format

Write a JSON array (one object per level, in order) to the file you are told. Each object:

```json
{ "n": 1, "name": "小河边", "theme": "meadow", "track": [["road", 70], ["water", 50], ["road", 70]] }
```

- `n`: level number (integer).
- `name`: a short Chinese name a parent can read aloud, 2–5 characters, cheerful and concrete (e.g. 小河边, 沙漠里, 雪山飞行). **Every name unique** within your range; avoid names likely used by other ranges by making them specific to your level's theme/track.
- `theme`: one of `meadow` (green grassland), `desert` (sand dunes, orange rocks), `snow` (snowy fields, pines), `beach` (sea shore, palm-like trees), `forest` (dense dark-green trees), `autumn` (orange/red trees), `sunset` (warm pink-orange sky), `candy` (pastel candy land). Vary themes so consecutive levels rarely share a theme (never 3 in a row), and use each theme several times across your range.
- `track`: list of `[type, length]`.

## Hard rules (a validator will reject violations)

1. `track` starts with `road` and ends with `road`.
2. Never two obstacles next to each other: every obstacle is followed by a `road`; never two `road`s in a row either.
3. Lengths (world units; full speed is 15 units/second): `road` 40–90, `water`/`bridge`/`sand` 40–70, `mountain` 60–85.
4. Number of obstacles per level by range: levels 1–10: 1–2; 11–30: 2–3; 31–60: 3–4; 61–100: 4–5. Never more than 5.
5. Introduce types gradually: levels 1–5 use only `water`; levels 6–10 add `bridge`; 11–15 add `sand`; 16–20 add `mountain`; from 21 on, anything.
6. Total track length 180–620.

## Design goals (judgement)

- Every level should feel different from its neighbours: change the theme, the order of obstacles, which obstacle repeats, rhythm (long calm roads vs. two quick obstacles), and length.
- Within a range, difficulty rises slowly with gentle "breather" levels (fewer obstacles, longer roads) every 4–6 levels.
- Make the theme fit the track when it helps (desert levels lean on sand, snow levels on mountains/bridges, beach levels on water), but not always.
- Toddler first: no level is a slog; a level with 5 obstacles should have longer roads between them.

Also write, next to the JSON, a short `notes` markdown file (≤150 words) explaining your difficulty curve and how you kept levels varied. Validate your JSON yourself with a small script against the hard rules before finishing.
