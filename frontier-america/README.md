# Frontier: America

A turn-based 4X strategy game played on a hex map of the contiguous United States.
Pure HTML, CSS and JavaScript: no build step and no dependencies.

**Play:** open `index.html` in a browser (double-clicking it works).

## The map

The map is generated from real geography each game (`js/data.js` → `FA.GEO`):

- The US outline, the Great Lakes and the Great Salt Lake are lon/lat polygons.
- Mountain ranges (Rockies, Cascades and Sierra Nevada, Appalachians, Ozarks, Black Hills and others)
  are ridge polylines that raise elevation, plus noise and basin-and-range hills in Nevada.
- Climate follows a west-to-east moisture model, which gives deserts in the Southwest, plains
  on the High Plains, forests in the East and the Pacific Northwest, and marshes on the Gulf
  and in the Everglades.
- Nineteen rivers, including the Mississippi, Missouri, Ohio, Colorado, Columbia and Rio Grande,
  are traced onto the grid.
- Resources follow the real regions: oil in Texas and Oklahoma, coal in Appalachia and Wyoming,
  gold in the Sierra, wheat and cattle on the plains, cotton in the South.
- A new city takes the name of the nearest real US city that is still unused, out of about 170.

## Rules in brief

- Nine fictional nations, each starting in a real region: Cascadia, Golden Coast Republic, Mesa Dominion,
  High Country Compact, Lone Star Union, Prairie Alliance, Great Lakes Federation, Gulf Coast League
  and Atlantic Commonwealth.
- 27 technologies from Agriculture to Rocketry, 16 unit types from Warrior to Tank, and
  16 buildings. Workers build farms, mines, lumber mills and ranches.
- Combat uses strength ratios. Terrain, fortification, rivers, veteran status, health, anti-cavalry
  bonuses and siege bonuses against cities all count. Ranged units take no retaliation, and cities
  bombard nearby enemies.
- Diplomacy covers contact, war declarations, peace treaties with a cooldown, and AI peace offers.
- There are three ways to win: science (build the Orbital Launch project), domination (hold every
  rival's original capital) and score (when the turn limit is reached).
- There are four difficulty levels and three map sizes. The game autosaves to `localStorage`
  every turn.

## Code layout

| File | Purpose |
| --- | --- |
| `js/data.js` | Geography, terrain, units, buildings, techs, factions |
| `js/hex.js` | Hex grid math (pointy-top, odd-r offset) and a seeded PRNG |
| `js/mapgen.js` | Builds the map from the geography data |
| `js/game.js` | Rules engine: movement, A* pathfinding, combat, cities, research, diplomacy, victory |
| `js/ai.js` | Computer opponents: expansion, workers, production, research, tactics, war and peace |
| `js/render.js` | Canvas renderer and minimap |
| `js/ui.js`, `js/main.js` | DOM panels, input (mouse, touch, pinch, keyboard) and the turn loop |

The engine (`data`, `hex`, `mapgen`, `game`, `ai`) never touches the DOM, so it also runs headless in Node.

## Tools

```bash
node tools/sim.js [seed] [turns] [size] [civs]   # full AI-vs-AI game with invariant checks
python3 tools/build.py out.html                  # bundle everything into one HTML file
```

`sim.js` checks after every turn that no tile is overstacked or shared between nations, that no unit
is standing on water or mountains, and that the unit and city indexes are consistent. At the end it
round-trips the save format.

## Controls

Click a unit, then click a tile to move or attack. The dashed line shows the route and how many
turns it takes. The tooltip predicts combat damage. Right-click moves without changing the selection.
On touch screens, the first tap previews the route and a second tap confirms it. Drag to pan and
pinch or scroll to zoom.

Keys: `N` next unit · `Space` skip · `F` fortify · `B` found city · `I` farm · `M` mine ·
`T` tech · `D` nations · `Enter` end turn · arrow keys pan · `+`/`-` zoom · `Esc` close.
