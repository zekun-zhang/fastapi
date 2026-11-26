// Headless AI-vs-AI simulation: node tools/sim.js [seed] [turns] [size] [civs]
const load = require("./load.js");
const FA = load(["data.js", "hex.js", "mapgen.js", "game.js", "ai.js"]);
const seed = +(process.argv[2] || 7), turns = +(process.argv[3] || 330), size = process.argv[4] || "standard", civs = +(process.argv[5] || 6);
const g = new FA.Game();
g.newGame({ seed, size, numCivs: civs, faction: "lakes", allAI: true, difficulty: "chieftain" });
const t0 = Date.now();
let lastReport = 0, maxTurnMs = 0;

function check() {
  const s = g.s;
  for (const id in s.units) {
    const u = s.units[id];
    if (!g.at[u.idx].includes(+id)) throw new Error("index mismatch unit " + id);
    if (!g.passable(u.idx)) throw new Error("unit on impassable " + id);
    if (!s.players[u.owner].alive) throw new Error("dead player's unit");
    if (u.hp <= 0) throw new Error("dead unit alive " + id);
  }
  for (let i = 0; i < g.at.length; i++) {
    const us = g.at[i].map(id => s.units[id]);
    if (us.some(u => !u)) throw new Error("dangling id at " + i);
    const owners = new Set(us.map(u => u.owner));
    if (owners.size > 1) throw new Error("mixed owners on tile " + i);
    if (us.filter(u => g.isMil(u)).length > 1 || us.filter(u => !g.isMil(u)).length > 1) throw new Error("overstack at " + i);
  }
  for (const id in s.cities) {
    const c = s.cities[id];
    if (s.tiles[c.idx].city !== +id) throw new Error("city index mismatch " + id);
    const m = g.milAt(c.idx);
    if (m && m.owner !== c.owner) throw new Error("enemy unit inside city " + c.name);
  }
}

g.aiPlay(0);
while (g.s.winner === null && g.s.turn <= turns) {
  const ts = Date.now();
  g.endTurn();
  maxTurnMs = Math.max(maxTurnMs, Date.now() - ts);
  check();
  if (g.s.turn - lastReport >= 30) {
    lastReport = g.s.turn;
    const row = g.s.players.map(p => p.alive
      ? `${p.key}:c${g.playerCities(p.id).length}/u${g.playerUnits(p.id).length}/t${Object.keys(p.techs).length}/$${p.gold}`
      : `${p.key}:dead`).join(" ");
    console.log(`T${g.s.turn} ${g.yearStr()} wars=${g.s.war.flat().filter(Boolean).length / 2} | ${row}`);
  }
}
// Round-trip a save.
const g2 = new FA.Game(); g2.load(g.serialize());
if (Object.keys(g2.s.units).length !== Object.keys(g.s.units).length) throw new Error("save/load mismatch");

console.log("winner:", g.s.winner !== null && g.s.winner >= 0 ? g.s.players[g.s.winner].name : null, g.s.winType, "turn", g.s.turn,
  "time", (Date.now() - t0) + "ms", "slowest turn", maxTurnMs + "ms");
console.log("scores:", g.s.players.map(p => p.key + "=" + g.score(p.id)).join(" "));
const kills = g.s.log.filter(e => /captured|destroyed|fallen/.test(e.m)).length;
console.log("combat events in last 300 log lines:", kills, "| save size KB:", (g.serialize().length / 1024).toFixed(0));
