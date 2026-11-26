// Frontier: America — rules engine. No DOM access here.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.Game = (function () {
  var T = FA.TERRAIN, U = FA.UNITS, B = FA.BUILDINGS, TECH = FA.TECHS, RES = FA.RESOURCES, IMP = FA.IMPROVEMENTS;
  var SIZES = { small: [58, 35], standard: [74, 45], large: [92, 56] };
  var DIFF = { settler: 0.8, chieftain: 1.0, warlord: 1.2, emperor: 1.45 };

  function Game() { this.listeners = []; }

  // Minimal binary min-heap of (item, priority).
  function Heap() { this.a = []; this.p = []; }
  Heap.prototype.size = function () { return this.a.length; };
  Heap.prototype.push = function (x, pr) {
    var a = this.a, p = this.p, i = a.length; a.push(x); p.push(pr);
    while (i > 0) { var j = (i - 1) >> 1; if (p[j] <= pr) break; a[i] = a[j]; p[i] = p[j]; i = j; }
    a[i] = x; p[i] = pr;
  };
  Heap.prototype.pop = function () {
    var a = this.a, p = this.p, top = a[0], x = a.pop(), px = p.pop(), n = a.length;
    if (n) {
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i, pm = px;
        if (l < n && p[l] < pm) { m = l; pm = p[l]; }
        if (r < n && p[r] < pm) { m = r; pm = p[r]; }
        if (m === i) break;
        a[i] = a[m]; p[i] = p[m]; i = m;
      }
      a[i] = x; p[i] = px;
    }
    return top;
  };

  // ---------- setup ----------
  Game.prototype.newGame = function (o) {
    var size = SIZES[o.size || "standard"], seed = (o.seed >>> 0) || ((Math.random() * 4294967295) >>> 0);
    var map = FA.MapGen.generate(seed, size[0], size[1]);
    var s = this.s = {
      v: 1, seed: seed, W: size[0], H: size[1], tiles: map.tiles, riverSegs: map.riverSegs, riverPaths: map.riverPaths,
      rng: { s: (seed ^ 0x9e3779b9) >>> 0 }, turn: 1, nextId: 1, units: {}, cities: {}, players: [],
      war: [], met: [], peaceTurn: [], usedNames: {}, log: [], winner: null, winType: null,
      difficulty: o.difficulty || "chieftain", proposals: [], capitals: {}, launchBy: null,
    };
    this.grid = new FA.Hex.Grid(s.W, s.H);
    var humanKey = o.faction || "lakes", n = Math.max(2, Math.min(FA.FACTIONS.length, o.numCivs || 6));
    var human = FA.FACTIONS.filter(function (f) { return f.key === humanKey; })[0] || FA.FACTIONS[0];
    var others = FA.FACTIONS.filter(function (f) { return f !== human; });
    // Pick rivals that are spread out: greedy farthest-first from the human start.
    var chosen = [human];
    while (chosen.length < n) {
      var best = null, bd = -1;
      for (var i = 0; i < others.length; i++) {
        if (chosen.indexOf(others[i]) >= 0) continue;
        var md = 1e9;
        for (var j = 0; j < chosen.length; j++) {
          var dx = (others[i].start[0] - chosen[j].start[0]) * 0.8, dy = others[i].start[1] - chosen[j].start[1];
          md = Math.min(md, dx * dx + dy * dy);
        }
        md *= 0.75 + this.rand() * 0.5;
        if (md > bd) { bd = md; best = others[i]; }
      }
      chosen.push(best);
    }
    for (var p = 0; p < chosen.length; p++) {
      var f = chosen[p];
      s.players.push({
        id: p, key: f.key, name: f.name, bare: !!f.bare, adj: f.adj, color: f.color, aggr: f.aggr,
        human: p === 0 && !o.allAI, alive: true, gold: 20, bulbs: 0, researching: null,
        techs: { agriculture: 1 }, explored: new Uint8Array(s.W * s.H), lastLostCity: -99, launched: false,
      });
      s.war.push([]); s.met.push([]); s.peaceTurn.push([]);
      for (var q = 0; q < chosen.length; q++) { s.war[p].push(false); s.met[p].push(p === q); s.peaceTurn[p].push(-99); }
    }
    // Start positions.
    for (var k = 0; k < s.players.length; k++) {
      var pl = s.players[k], fdef = chosen[k];
      var start = this.findStart(fdef.start[0], fdef.start[1]);
      this.createUnit("settler", k, start);
      var ns = this.grid.neighbors(start).filter(this.isLand.bind(this));
      this.createUnit("warrior", k, ns[0] !== undefined ? ns[0] : start);
      this.createUnit("scout", k, ns[1] !== undefined ? ns[1] : start);
      if (!pl.human && DIFF[s.difficulty] >= 1.2) this.createUnit("warrior", k, ns[2] !== undefined ? ns[2] : start);
      if (!pl.human && DIFF[s.difficulty] >= 1.45) this.createUnit("worker", k, start);
    }
    this.rebuildIndex();
    this.updateTerritory();
    for (var v = 0; v < s.players.length; v++) this.updateVision(v);
    this.beginPlayerTurn(0);
    this.addLog(-1, "The year is " + this.yearStr() + ". Found your first city.");
    return this;
  };

  Game.prototype.findStart = function (lon, lat) {
    var c = FA.MapGen.tileAt(this.grid, lon, lat), s = this.s, self = this;
    var cand = this.grid.range(c, 5), best = c, bs = -1e9;
    cand.forEach(function (t) {
      if (!self.isLand(t) || T[s.tiles[t].t].impassable) return;
      if (self.s.units && self.unitsAtRaw(t).length) return;
      var sc = self.siteScore(t, -1) - self.grid.dist(t, c) * 3;
      if (sc > bs) { bs = sc; best = t; }
    });
    return best;
  };

  Game.prototype.load = function (json) {
    var s = this.s = typeof json === "string" ? JSON.parse(json) : json;
    this.grid = new FA.Hex.Grid(s.W, s.H);
    s.players.forEach(function (p) {
      if (typeof p.explored === "string") {
        var a = new Uint8Array(s.W * s.H);
        for (var i = 0; i < p.explored.length; i++) a[i] = p.explored.charCodeAt(i) - 48;
        p.explored = a;
      }
    });
    this.rebuildIndex();
    this.updateTerritory();
    for (var v = 0; v < s.players.length; v++) this.updateVision(v);
    return this;
  };

  Game.prototype.serialize = function () {
    var s = this.s;
    return JSON.stringify(s, function (k, v) {
      if (k === "explored") { var o = ""; for (var i = 0; i < v.length; i++) o += v[i] ? "1" : "0"; return o; }
      if (k === "_y") return undefined;
      return v;
    });
  };

  Game.prototype.on = function (fn) { this.listeners.push(fn); };
  Game.prototype.emit = function (type, data) { for (var i = 0; i < this.listeners.length; i++) this.listeners[i](type, data || {}); };
  Game.prototype.rand = function () { return FA.rng(this.s ? this.s.rng : (this._r = this._r || { s: 12345 })); };
  Game.prototype.addLog = function (pid, msg, kind) {
    var e = { t: this.s.turn, p: pid, m: msg, k: kind || "info" };
    this.s.log.push(e);
    if (this.s.log.length > 300) this.s.log.shift();
    this.emit("log", e);
  };

  // ---------- basic queries ----------
  Game.prototype.tile = function (i) { return this.s.tiles[i]; };
  Game.prototype.isLand = function (i) { return !T[this.s.tiles[i].t].water; };
  Game.prototype.passable = function (i) { var t = T[this.s.tiles[i].t]; return !t.water && !t.impassable; };
  Game.prototype.rebuildIndex = function () {
    var s = this.s; this.at = new Array(s.W * s.H);
    for (var i = 0; i < this.at.length; i++) this.at[i] = [];
    for (var id in s.units) this.at[s.units[id].idx].push(+id);
    s.tiles.forEach(function (t) { t.city = -1; });
    for (var cid in s.cities) s.tiles[s.cities[cid].idx].city = +cid;
  };
  Game.prototype.unitsAtRaw = function (i) { return this.at ? this.at[i] : []; };
  Game.prototype.unitsAt = function (i) { var s = this.s; return this.at[i].map(function (id) { return s.units[id]; }); };
  Game.prototype.cityAt = function (i) { var c = this.s.tiles[i].city; return c >= 0 ? this.s.cities[c] : null; };
  Game.prototype.isMil = function (u) { return U[u.type].cls !== "civilian"; };
  Game.prototype.milAt = function (i) { var us = this.unitsAt(i); for (var k = 0; k < us.length; k++) if (this.isMil(us[k])) return us[k]; return null; };
  Game.prototype.civAt = function (i) { var us = this.unitsAt(i); for (var k = 0; k < us.length; k++) if (!this.isMil(us[k])) return us[k]; return null; };
  Game.prototype.playerUnits = function (pid) { var o = [], s = this.s; for (var id in s.units) if (s.units[id].owner === pid) o.push(s.units[id]); return o; };
  Game.prototype.playerCities = function (pid) { var o = [], s = this.s; for (var id in s.cities) if (s.cities[id].owner === pid) o.push(s.cities[id]); return o; };
  Game.prototype.hasTech = function (pid, t) { return !t || !!this.s.players[pid].techs[t]; };
  Game.prototype.atWar = function (a, b) { return a !== b && a >= 0 && b >= 0 && this.s.war[a][b]; };
  Game.prototype.yearOf = function (t) {
    if (t <= 75) return -4000 + (t - 1) * 40;
    if (t <= 135) return -1040 + (t - 75) * 25;
    if (t <= 200) return 460 + (t - 135) * 15;
    if (t <= 260) return 1435 + (t - 200) * 5;
    return 1735 + (t - 260) * 2;
  };
  Game.prototype.yearStr = function (t) { var y = this.yearOf(t || this.s.turn); return y < 0 ? (-y) + " BC" : y + " AD"; };
  Game.prototype.era = function (pid) {
    var mx = 0, pt = this.s.players[pid].techs;
    for (var k in pt) mx = Math.max(mx, TECH[k].col);
    return FA.ERAS[Math.min(FA.ERAS.length - 1, mx)];
  };
  Game.prototype.mult = function (pid) { return this.s.players[pid].human ? 1 : DIFF[this.s.difficulty]; };

  // ---------- units ----------
  Game.prototype.createUnit = function (type, owner, idx, vet) {
    var s = this.s, id = s.nextId++;
    var u = { id: id, type: type, owner: owner, idx: idx, hp: 100, mp: U[type].moves, fort: false, sleep: false, path: null, acted: false, attacked: false, work: null, vet: !!vet };
    s.units[id] = u;
    if (this.at) this.at[idx].push(id);
    return u;
  };
  Game.prototype.removeUnit = function (u) {
    var a = this.at[u.idx], k = a.indexOf(u.id);
    if (k >= 0) a.splice(k, 1);
    delete this.s.units[u.id];
    this.emit("unitRemoved", { id: u.id });
  };
  Game.prototype.placeUnit = function (u, idx) {
    var a = this.at[u.idx], k = a.indexOf(u.id);
    if (k >= 0) a.splice(k, 1);
    u.idx = idx; this.at[idx].push(u.id);
  };
  Game.prototype.sight = function (u) {
    var r = FA.CONFIG.baseSight + (U[u.type].cls === "recon" ? 1 : 0);
    if (this.s.tiles[u.idx].t === "hills") r++;
    return Math.min(3, r);
  };

  Game.prototype.moveCost = function (u, to) {
    var tt = T[this.s.tiles[to].t];
    if (tt.water || tt.impassable) return Infinity;
    return tt.cost;
  };

  // Can unit u end its move on tile 'to' (no combat)?
  Game.prototype.canEnter = function (u, to) {
    if (!this.passable(to)) return false;
    var us = this.unitsAt(to), mil = this.isMil(u);
    for (var k = 0; k < us.length; k++) {
      var o = us[k];
      if (o.owner !== u.owner) {
        // Military units may capture lone enemy civilians.
        if (!this.isMil(o) && mil && this.atWar(u.owner, o.owner) && !this.milAt(to)) continue;
        return false;
      }
      if (this.isMil(o) === mil) return false;
    }
    var c = this.cityAt(to);
    if (c && c.owner !== u.owner) return false;
    return true;
  };

  // Is there something on 'to' that u could attack?
  Game.prototype.attackTarget = function (u, to) {
    if (!this.isMil(u) || U[u.type].str <= 0) return null;
    var c = this.cityAt(to);
    if (c && c.owner !== u.owner && this.atWar(u.owner, c.owner)) return { city: c };
    var m = this.milAt(to);
    if (m && m.owner !== u.owner && this.atWar(u.owner, m.owner)) return { unit: m };
    return null;
  };

  // A* path. Returns array of tile indices from (excluding) start to goal, or null.
  // opts.attack: allow goal to be an attack target.
  Game.prototype.findPath = function (u, goal, opts) {
    opts = opts || {};
    var s = this.s, grid = this.grid, start = u.idx, self = this;
    if (start === goal) return [];
    var goalOk = this.passable(goal) && (this.canEnter(u, goal) || (opts.attack && this.attackTarget(u, goal)));
    if (!goalOk) return null;
    var N = s.W * s.H, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    var heap = new Heap(); heap.push(start, 0); g[start] = 0;
    var maxNodes = opts.maxNodes || 6000, count = 0;
    var vis = s.players[u.owner].explored;
    while (heap.size()) {
      var cur = heap.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (++count > maxNodes) return null;
      for (var k = 0; k < 6; k++) {
        var n = grid.nb[cur * 6 + k];
        if (n < 0 || closed[n]) continue;
        var cost;
        if (s.players[u.owner].human && !vis[n] && n !== goal) cost = 1.5; // unknown: guess
        else {
          if (!this.passable(n)) continue;
          cost = this.moveCost(u, n);
          if (n !== goal) {
            var blk = false, us = this.at[n];
            for (var z = 0; z < us.length; z++) {
              var o = s.units[us[z]];
              if (o.owner !== u.owner) { blk = true; break; }
            }
            var cc = this.cityAt(n);
            if (cc && cc.owner !== u.owner) blk = true;
            if (blk) continue;
            if (us.length) cost += 0.3; // mild avoidance of own stacks
          }
        }
        var ng = g[cur] + cost;
        if (ng < g[n]) { g[n] = ng; from[n] = cur; heap.push(n, ng + grid.dist(n, goal)); }
      }
    }
    if (from[goal] < 0) return null;
    var path = [], x = goal;
    while (x !== start) { path.push(x); x = from[x]; }
    return path.reverse();
  };

  // Tiles reachable this turn (for highlighting): map idx -> remaining mp.
  Game.prototype.reachable = function (u) {
    var out = {}, s = this.s, grid = this.grid;
    if (u.mp <= 0) return out;
    var best = {}; best[u.idx] = u.mp;
    var q = [u.idx];
    while (q.length) {
      var cur = q.shift(), mp = best[cur];
      if (mp <= 0) continue;
      for (var k = 0; k < 6; k++) {
        var n = grid.nb[cur * 6 + k];
        if (n < 0 || !this.passable(n)) continue;
        if (!this.canEnter(u, n)) {
          // Allow passing over own units of the same layer.
          var own = this.at[n].every(function (id) { return s.units[id].owner === u.owner; });
          var cc = this.cityAt(n);
          if (!own || (cc && cc.owner !== u.owner)) continue;
        }
        var left = Math.max(0, mp - this.moveCost(u, n));
        if (best[n] === undefined || left > best[n]) { best[n] = left; q.push(n); }
      }
    }
    for (var key in best) if (+key !== u.idx && this.canEnter(u, +key)) out[key] = best[key];
    return out;
  };

  // Step one tile. Returns true if moved.
  Game.prototype.step = function (u, to) {
    if (u.mp <= 0 || !this.grid.isAdj(u.idx, to) || !this.canEnter(u, to)) return false;
    var cost = this.moveCost(u, to);
    // Capture enemy civilian.
    var civ = this.civAt(to);
    if (civ && civ.owner !== u.owner) this.captureCivilian(u, civ);
    this.placeUnit(u, to);
    u.mp = Math.max(0, u.mp - cost);
    u.fort = false; u.sleep = false; u.acted = true;
    if (u.work) u.work = null;
    this.updateVision(u.owner);
    this.emit("unitMoved", { id: u.id, to: to });
    return true;
  };

  Game.prototype.captureCivilian = function (u, civ) {
    var old = civ.owner, type = civ.type === "settler" ? "worker" : civ.type;
    this.removeUnit(civ);
    var nu = this.createUnit(type, u.owner, civ.idx);
    nu.mp = 0;
    this.addLog(u.owner, "Captured a " + this.s.players[old].adj + " " + U[civ.type].name + ".", "combat");
    this.addLog(old, "Our " + U[civ.type].name + " was captured by " + FA.the(this.s.players[u.owner]) + "!", "bad");
    this.checkElimination(old);
  };

  // Move along a path as far as mp allows. Opportunistically attacks at the end.
  Game.prototype.moveTo = function (u, goal) {
    var path = this.findPath(u, goal, { attack: true });
    if (!path) return false;
    u.path = path;
    return this.continuePath(u);
  };
  Game.prototype.continuePath = function (u) {
    var moved = false;
    while (u.path && u.path.length && u.mp > 0 && this.s.units[u.id]) {
      var nx = u.path[0];
      if (u.path.length === 1 && this.attackTarget(u, nx)) {
        if (this.canAttack(u, nx)) { this.attack(u, nx); moved = true; }
        u.path = null; break;
      }
      if (!this.step(u, nx)) {
        // Path blocked: try recomputing once.
        var goal = u.path[u.path.length - 1], np = this.findPath(u, goal, { attack: true });
        if (!np || !np.length || np[0] === nx && !this.canEnter(u, nx)) { u.path = null; break; }
        u.path = np; continue;
      }
      u.path.shift(); moved = true;
    }
    if (u.path && !u.path.length) u.path = null;
    return moved;
  };

  // ---------- combat ----------
  Game.prototype.unitStr = function (u, defending, vsUnit) {
    var d = U[u.type], s = d.str;
    var m = 1;
    if (u.vet) m += 0.25;
    if (defending) {
      var tt = T[this.s.tiles[u.idx].t];
      if (d.cls !== "mounted") m += tt.def;
      if (u.fort) m += 0.25;
      if (this.s.tiles[u.idx].river) m += 0.1;
    }
    if (vsUnit && d.antiMounted && U[vsUnit.type].cls === "mounted") m += d.antiMounted;
    m *= 0.5 + 0.5 * u.hp / 100;
    return Math.max(0.5, s * m);
  };
  Game.prototype.rangedStr = function (u) {
    var d = U[u.type];
    return d.rstr * (1 + (u.vet ? 0.25 : 0)) * (0.5 + 0.5 * u.hp / 100);
  };
  Game.prototype.cityStr = function (c) {
    var pl = this.s.players[c.owner], best = 8;
    for (var k in U) if (U[k].cls === "melee" && this.hasTech(c.owner, U[k].tech)) best = Math.max(best, U[k].str);
    var str = 5 + c.pop * 1.0 + best * 0.6;
    for (var b in c.bld) if (B[b].cityDef) str += B[b].cityDef * (best / 20 + 0.5);
    if (c.capital) str += 3;
    var gar = this.milAt(c.idx);
    if (gar && gar.owner === c.owner) str += U[gar.type].str * 0.4;
    if (!pl.human) str *= Math.sqrt(DIFF[this.s.difficulty]);
    return str;
  };
  Game.prototype.cityMaxHp = function (c) {
    var hp = FA.CONFIG.cityBaseHp;
    for (var b in c.bld) if (B[b].cityHp) hp += B[b].cityHp;
    return hp;
  };
  function dmg(r, rnd) { return Math.max(1, Math.round(30 * Math.pow(r, 1.25) * (0.8 + rnd * 0.4))); }

  Game.prototype.canAttack = function (u, to) {
    if (u.mp <= 0 || u.attacked) return false;
    var tgt = this.attackTarget(u, to);
    if (!tgt) return false;
    var d = U[u.type], dist = this.grid.dist(u.idx, to);
    if (d.range) return dist <= d.range;
    return dist === 1;
  };

  // Predicts combat: returns {dDef, dAtk} expected damage.
  Game.prototype.predict = function (u, to) {
    var tgt = this.attackTarget(u, to), d = U[u.type];
    if (!tgt) return null;
    var A, D;
    if (tgt.city) {
      A = d.range ? this.rangedStr(u) : this.unitStr(u, false);
      if (d.vsCity) A *= 1 + d.vsCity;
      D = this.cityStr(tgt.city);
    } else {
      A = d.range ? this.rangedStr(u) : this.unitStr(u, false, tgt.unit);
      D = this.unitStr(tgt.unit, true, u);
    }
    var r = A / D;
    return { dDef: dmg(r, 0.5), dAtk: d.range ? 0 : dmg(1 / r, 0.5), tgt: tgt };
  };

  Game.prototype.attack = function (u, to) {
    if (!this.canAttack(u, to)) return false;
    var p = this.predict(u, to), tgt = p.tgt, d = U[u.type], s = this.s, r1 = this.rand(), r2 = this.rand();
    var dDef = Math.max(1, Math.round(p.dDef * (0.8 + r1 * 0.4))), dAtk = d.range ? 0 : Math.max(1, Math.round(p.dAtk * (0.8 + r2 * 0.4)));
    u.attacked = true; u.acted = true; u.fort = false;
    u.mp = (d.cls === "mounted" && !d.range) ? Math.max(0, u.mp - 1) : 0;
    var atkName = s.players[u.owner].adj + " " + d.name;
    var defOwner = tgt.city ? tgt.city.owner : tgt.unit.owner;
    if (tgt.city) {
      var c = tgt.city;
      c.hp = Math.max(0, c.hp - dDef);
      u.hp -= dAtk;
      this.emit("combat", { at: to, from: u.idx, dDef: dDef, dAtk: dAtk });
      if (u.hp <= 0) {
        this.addLog(u.owner, "Our " + d.name + " died assaulting " + c.name + ".", "bad");
        this.addLog(defOwner, c.name + " repelled a " + atkName + ".", "combat");
        this.removeUnit(u);
      } else if (c.hp <= 0 && !d.range) {
        this.captureCity(u, c);
      } else {
        this.addLog(defOwner, c.name + " is under attack by a " + atkName + " (-" + dDef + " HP).", "bad");
      }
    } else {
      var v = tgt.unit;
      v.hp -= dDef; u.hp -= dAtk;
      this.emit("combat", { at: to, from: u.idx, dDef: dDef, dAtk: dAtk });
      var vName = s.players[v.owner].adj + " " + U[v.type].name;
      if (v.hp <= 0) {
        this.addLog(u.owner, "Our " + d.name + " destroyed a " + vName + ".", "good");
        this.addLog(v.owner, "Our " + U[v.type].name + " was destroyed by a " + atkName + ".", "bad");
        this.removeUnit(v);
        if (u.hp <= 0) u.hp = 1;
        // Melee victor advances if possible.
        if (!d.range && this.canEnter(u, to)) {
          var civ = this.civAt(to);
          if (civ && civ.owner !== u.owner) this.captureCivilian(u, civ);
          this.placeUnit(u, to); this.updateVision(u.owner);
        }
        this.checkElimination(v.owner);
      } else if (u.hp <= 0) {
        this.addLog(u.owner, "Our " + d.name + " was killed attacking a " + vName + ".", "bad");
        this.addLog(v.owner, "Our " + U[v.type].name + " defeated an attacking " + atkName + ".", "good");
        this.removeUnit(u);
      } else if (s.players[v.owner].human) {
        this.addLog(v.owner, "Our " + U[v.type].name + " was attacked by a " + atkName + " (-" + dDef + " HP).", "bad");
      }
    }
    this.meet(u.owner, defOwner);
    return true;
  };

  Game.prototype.cityBombard = function (c) {
    if (c.shot || c.hp <= 0) return;
    var best = null, bhp = 1e9, self = this;
    this.grid.forNear(c.idx, 2, function (t) {
      var m = self.milAt(t);
      if (m && self.atWar(c.owner, m.owner) && m.hp < bhp) { bhp = m.hp; best = m; }
    });
    if (!best) return;
    var A = this.cityStr(c) * 0.85, D = this.unitStr(best, true);
    var dd = dmg(A / D, this.rand());
    best.hp -= dd; c.shot = true;
    this.emit("combat", { at: best.idx, from: c.idx, dDef: dd, dAtk: 0 });
    if (best.hp <= 0) {
      this.addLog(c.owner, c.name + " destroyed an enemy " + U[best.type].name + ".", "good");
      this.addLog(best.owner, "Our " + U[best.type].name + " was destroyed by the guns of " + c.name + ".", "bad");
      var o = best.owner; this.removeUnit(best); this.checkElimination(o);
    } else if (this.s.players[best.owner].human) {
      this.addLog(best.owner, c.name + " fired on our " + U[best.type].name + " (-" + dd + " HP).", "bad");
    }
  };

  Game.prototype.captureCity = function (u, c) {
    var s = this.s, old = c.owner, nw = u.owner;
    var gar = this.milAt(c.idx);
    if (gar) this.removeUnit(gar);
    var civ = this.civAt(c.idx);
    if (civ && civ.owner !== nw) this.captureCivilian(u, civ);
    c.owner = nw; c.hp = Math.round(this.cityMaxHp(c) * 0.25); c.pop = Math.max(1, c.pop - 1);
    c.prod = 0; c.build = null; c.food = 0; c.capital = false; c.shot = true;
    var bl = Object.keys(c.bld); if (bl.length) delete c.bld[bl[(this.rand() * bl.length) | 0]];
    this.placeUnit(u, c.idx); u.mp = 0;
    s.players[old].lastLostCity = s.turn;
    this.addLog(nw, "We captured " + c.name + "!", "good");
    this.addLog(old, c.name + " has fallen to " + FA.the(s.players[nw]) + "!", "bad");
    if (!s.players[nw].human) this.emit("cityCaptured", { city: c.id, by: nw, from: old });
    // New palace if the loser lost their capital.
    var rem = this.playerCities(old);
    if (rem.length && !rem.some(function (x) { return x.capital; })) {
      rem.sort(function (a, b) { return b.pop - a.pop; })[0].capital = true;
    }
    this.updateTerritory(); this.updateVision(nw); this.updateVision(old);
    this.checkElimination(old);
    this.checkVictory();
  };

  Game.prototype.checkElimination = function (pid) {
    var s = this.s, p = s.players[pid];
    if (!p.alive) return;
    if (this.playerCities(pid).length) return;
    if (this.playerUnits(pid).some(function (u) { return u.type === "settler"; })) return;
    p.alive = false;
    var self = this;
    this.playerUnits(pid).forEach(function (u) { self.removeUnit(u); });
    for (var q = 0; q < s.players.length; q++) { s.war[pid][q] = s.war[q][pid] = false; }
    this.addLog(-1, FA.The(p) + " has been destroyed!", p.human ? "bad" : "warn");
    this.emit("eliminated", { pid: pid });
    this.checkVictory();
  };

  // ---------- cities ----------
  Game.prototype.nearestPlace = function (idx) {
    var t = this.s.tiles[idx], best = null, bd = 1e9, used = this.s.usedNames;
    FA.GEO.places.forEach(function (p) {
      if (used[p[0]]) return;
      var dx = (p[1] - t.lon) * 0.8, dy = p[2] - t.lat, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = p[0]; }
    });
    if (best && bd < 3.2 * 3.2) return best;
    var base = best || "Frontier", n = 2;
    while (used["New " + base + (n > 2 ? " " + n : "")]) n++;
    return "New " + base + (n > 2 ? " " + n : "");
  };

  Game.prototype.canFound = function (u, idx) {
    idx = idx === undefined ? u.idx : idx;
    if (u.type !== "settler" || !this.passable(idx)) return false;
    var t = this.s.tiles[idx];
    if (t.owner >= 0 && t.owner !== u.owner) return false;
    var s = this.s;
    for (var id in s.cities) if (this.grid.dist(s.cities[id].idx, idx) < FA.CONFIG.cityMinDist) return false;
    return true;
  };

  Game.prototype.foundCity = function (u) {
    if (!this.canFound(u)) return null;
    var s = this.s, id = s.nextId++, name = this.nearestPlace(u.idx);
    s.usedNames[name] = 1;
    var first = this.playerCities(u.owner).length === 0 && !s.capitals[u.owner];
    var c = { id: id, name: name, owner: u.owner, idx: u.idx, pop: 1, food: 0, prod: 0, build: null, bld: {}, hp: FA.CONFIG.cityBaseHp, capital: first, founded: s.turn, shot: false, orig: u.owner };
    if (!this.playerCities(u.owner).length) c.capital = true;
    s.cities[id] = c;
    s.tiles[u.idx].city = id;
    s.tiles[u.idx].imp = null;
    if (first) s.capitals[u.owner] = id;
    var owner = u.owner;
    this.removeUnit(u);
    this.updateTerritory();
    this.updateVision(owner);
    this.addLog(owner, "Founded " + name + (c.capital ? " (capital)" : "") + ".", "good");
    this.emit("cityFounded", { city: id });
    return c;
  };

  Game.prototype.cityRadius = function (c) {
    var r = 1 + (c.pop >= 3 ? 1 : 0) + (c.pop >= 7 ? 1 : 0) + (this.s.turn - c.founded >= 30 ? 1 : 0);
    return Math.min(3, r);
  };

  Game.prototype.updateTerritory = function () {
    var s = this.s, grid = this.grid, bestD = new Int8Array(s.W * s.H).fill(99), self = this;
    for (var i = 0; i < s.tiles.length; i++) { s.tiles[i].owner = -1; s.tiles[i].wc = -1; }
    var ids = Object.keys(s.cities).map(Number).sort(function (a, b) { return a - b; });
    ids.forEach(function (id) {
      var c = s.cities[id], R = self.cityRadius(c);
      grid.forNear(c.idx, R, function (t, d) {
        if (s.tiles[t].city >= 0 && s.tiles[t].city !== id) return;
        if (d < bestD[t]) { bestD[t] = d; s.tiles[t].owner = c.owner; s.tiles[t].wc = id; }
      });
    });
  };

  Game.prototype.tileYield = function (idx, pid, city) {
    var t = this.s.tiles[idx], td = T[t.t], f = td.f, p = td.p, g = td.g;
    if (t.river && !td.water) { g += 1; if (t.t === "desert") f += 2; }
    if (t.res) {
      var r = RES[t.res];
      if (pid < 0 || this.hasTech(pid, r.tech)) { f += r.f; p += r.p; g += r.g; }
    }
    if (t.imp) { var im = IMP[t.imp]; f += im.f; p += im.p; g += im.g; }
    if (t.imp === "mine" && pid >= 0 && this.hasTech(pid, "railroad")) p += 1;
    if (t.imp === "farm" && pid >= 0 && this.hasTech(pid, "electricity")) f += 1;
    if (td.water && city && city.bld.harbor) f += 1;
    return { f: f, p: p, g: g };
  };

  Game.prototype.siteScore = function (idx, pid) {
    var s = this.s, sc = 0, self = this, water = false;
    if (!this.passable(idx)) return -1e9;
    this.grid.forNear(idx, 2, function (t, d) {
      var y = self.tileYield(t, pid);
      var v = y.f * 1.3 + y.p * 1.0 + y.g * 0.5;
      if (T[s.tiles[t].t].impassable) v = 0;
      if (T[s.tiles[t].t].water) { water = true; v *= 0.7; }
      if (s.tiles[t].owner >= 0 && s.tiles[t].owner !== pid) v *= 0.2;
      sc += d <= 1 ? v * 1.5 : v;
    });
    if (s.tiles[idx].river) sc += 6;
    if (water) sc += 3;
    if (s.tiles[idx].t === "hills") sc += 3;
    return sc;
  };

  // Computes worked tiles and totals for a city.
  Game.prototype.cityYields = function (c) {
    var s = this.s, self = this, pid = c.owner, cands = [];
    this.grid.forNear(c.idx, 3, function (t) {
      if (t === c.idx || s.tiles[t].wc !== c.id || T[s.tiles[t].t].impassable) return;
      var m = self.milAt(t);
      if (m && m.owner !== pid) return;
      var y = self.tileYield(t, pid, c);
      cands.push({ t: t, y: y });
    });
    var center = this.tileYield(c.idx, pid, c);
    center.f = Math.max(2, center.f); center.p = Math.max(1, center.p) + 1; center.g += 1;
    var F = center.f, P = center.p, Gd = center.g, worked = [];
    var avail = cands.slice();
    for (var n = 0; n < c.pop && avail.length; n++) {
      var needFood = F - (n + 1) * 2 < 2;
      var bi = 0, bv = -1;
      for (var k = 0; k < avail.length; k++) {
        var y = avail[k].y, v = y.f * (needFood ? 1.7 : 1.05) + y.p * 1.15 + y.g * 0.6;
        if (v > bv) { bv = v; bi = k; }
      }
      var pick = avail.splice(bi, 1)[0];
      worked.push(pick.t); F += pick.y.f; P += pick.y.p; Gd += pick.y.g;
    }
    var S = c.pop * 1.0 + (c.capital ? 3 : 0), fp = 0, pp = 0, gp = 0, sp = 0;
    if (c.capital) Gd += 2;
    for (var b in c.bld) {
      var bd = B[b];
      F += bd.f || 0; P += bd.p || 0; Gd += bd.g || 0; S += bd.s || 0;
      pp += bd.pPct || 0; gp += bd.gPct || 0; sp += bd.sPct || 0;
    }
    var m = this.mult(pid);
    var food = F - c.pop * 2;
    var prod = Math.max(1, Math.round(P * (1 + pp) * m));
    var gold = Math.round(Gd * (1 + gp));
    var sci = Math.round(S * (1 + sp) * m);
    return (c._y = { food: food, prod: prod, gold: gold, sci: sci, worked: worked, foodTotal: F });
  };

  Game.prototype.growthNeed = function (c) { return Math.round(15 + 7 * (c.pop - 1) + Math.pow(c.pop - 1, 1.6)); };

  Game.prototype.itemCost = function (item) {
    if (item.k === "unit") return U[item.id].cost;
    if (item.k === "bld") return B[item.id].cost;
    if (item.k === "proj") return FA.PROJECTS[item.id].cost;
    return Infinity;
  };
  Game.prototype.itemName = function (item) {
    if (!item) return "Nothing";
    if (item.k === "wealth") return "Wealth";
    if (item.k === "research") return "Research";
    return item.k === "unit" ? U[item.id].name : item.k === "bld" ? B[item.id].name : FA.PROJECTS[item.id].name;
  };

  Game.prototype.isCoastal = function (idx) {
    var s = this.s;
    return this.grid.neighbors(idx).some(function (n) { var tt = s.tiles[n].t; return tt === "coast" || tt === "ocean" || tt === "lake"; });
  };

  Game.prototype.buildOptions = function (c) {
    var pid = c.owner, out = [], self = this;
    for (var k in U) {
      var d = U[k];
      if (!this.hasTech(pid, d.tech)) continue;
      if (d.obsolete && this.hasTech(pid, d.obsolete)) continue;
      out.push({ k: "unit", id: k });
    }
    for (var b in B) {
      var bd = B[b];
      if (c.bld[b] || !this.hasTech(pid, bd.tech)) continue;
      if (bd.coastal && !this.isCoastal(c.idx)) continue;
      if (bd.needs && !c.bld[bd.needs]) continue;
      out.push({ k: "bld", id: b });
    }
    for (var pj in FA.PROJECTS) {
      if (!this.hasTech(pid, FA.PROJECTS[pj].tech) || this.s.players[pid].launched) continue;
      var other = Object.keys(this.s.cities).some(function (id) { var cc = self.s.cities[id]; return cc !== c && cc.owner === pid && cc.build && cc.build.k === "proj"; });
      if (!other) out.push({ k: "proj", id: pj });
    }
    out.push({ k: "wealth", id: "wealth" });
    if (this.hasTech(pid, "writing")) out.push({ k: "research", id: "research" });
    return out;
  };
  Game.prototype.canBuild = function (c, item) {
    return this.buildOptions(c).some(function (o) { return o.k === item.k && o.id === item.id; });
  };
  Game.prototype.setBuild = function (c, item) {
    if (item && !this.canBuild(c, item)) return false;
    if (c.build && item && (c.build.k !== item.k)) c.prod = Math.floor(c.prod * 0.75);
    c.build = item;
    return true;
  };
  Game.prototype.buyCost = function (c) {
    if (!c.build || c.build.k === "proj" || c.build.k === "wealth" || c.build.k === "research") return Infinity;
    var rem = Math.max(0, this.itemCost(c.build) - c.prod);
    return Math.round(rem * 2.2 + 10 + Math.pow(rem, 1.1) * 0.3);
  };
  Game.prototype.buy = function (c) {
    var p = this.s.players[c.owner], cost = this.buyCost(c);
    if (cost > p.gold || c.bought) return false;
    p.gold -= cost; c.prod = this.itemCost(c.build); c.bought = true;
    this.addLog(c.owner, "Purchased " + this.itemName(c.build) + " in " + c.name + ".");
    return true;
  };

  Game.prototype.completeItem = function (c) {
    var s = this.s, it = c.build, pl = s.players[c.owner];
    if (it.k === "unit") {
      var d = U[it.id];
      if (it.id === "settler" && c.pop < 2) return false; // wait to grow
      var spot = this.spawnSpot(c, d.cls === "civilian");
      if (spot < 0) return false;
      if (it.id === "settler") c.pop -= 1;
      this.createUnit(it.id, c.owner, spot, !!c.bld.barracks && d.cls !== "civilian");
      this.addLog(c.owner, c.name + " trained a " + d.name + ".");
    } else if (it.k === "bld") {
      c.bld[it.id] = 1;
      if (B[it.id].cityHp) c.hp += B[it.id].cityHp;
      this.addLog(c.owner, c.name + " built a " + B[it.id].name + ".");
      c.build = null;
    } else if (it.k === "proj") {
      pl.launched = true; s.launchBy = c.owner;
      this.addLog(-1, FA.The(pl) + " completed the Orbital Launch from " + c.name + "!", pl.human ? "good" : "warn");
      c.build = null;
      this.checkVictory();
    }
    c.prod -= this.itemCost(it);
    c.prod = Math.max(0, c.prod);
    return true;
  };

  Game.prototype.spawnSpot = function (c, civ) {
    var self = this, probe = { type: civ ? "worker" : "warrior", owner: c.owner };
    var ok = function (t) {
      return self.canEnter(probe, t) && self.at[t].every(function (id) { return self.s.units[id].owner === c.owner; });
    };
    if (ok(c.idx)) return c.idx;
    var ns = this.grid.neighbors(c.idx);
    for (var i = 0; i < ns.length; i++) if (ok(ns[i])) return ns[i];
    return -1;
  };

  // ---------- improvements ----------
  Game.prototype.improvementFor = function (idx, pid) {
    var t = this.s.tiles[idx], out = [];
    if (!this.passable(idx) || t.city >= 0) return out;
    if (t.owner >= 0 && t.owner !== pid) return out;
    var mineRes = { gold: 1, silver: 1, coal: 1, oil: 1 }, ranchRes = { cattle: 1, horses: 1 };
    if (t.res && mineRes[t.res]) out.push("mine");
    else if (t.res && ranchRes[t.res]) out.push("ranch");
    else if (t.t === "hills") out.push("mine");
    else if (t.t === "forest") { if (this.hasTech(pid, "engineering")) out.push("mill"); }
    else if (t.t === "grassland" || t.t === "plains" || (t.t === "desert" && t.river)) out.push("farm");
    if (t.t === "hills" && !t.res && t.river) out.push("farm");
    var self = this;
    return out.filter(function (k) { return k !== t.imp && self.hasTech(pid, IMP[k].tech); });
  };
  Game.prototype.startWork = function (u, kind) {
    if (u.type !== "worker" || this.improvementFor(u.idx, u.owner).indexOf(kind) < 0) return false;
    u.work = { k: kind, left: IMP[kind].turns }; u.mp = 0; u.acted = true; u.path = null;
    return true;
  };

  // ---------- research ----------
  Game.prototype.techCost = function (pid, t) {
    var n = this.playerCities(pid).length;
    return Math.round(TECH[t].cost * 2.2 * (1 + 0.075 * TECH[t].col) * (1 + 0.05 * Math.max(0, n - 3)));
  };
  Game.prototype.availableTechs = function (pid) {
    var pt = this.s.players[pid].techs, out = [];
    for (var k in TECH) if (!pt[k] && TECH[k].req.every(function (r) { return pt[r]; })) out.push(k);
    return out;
  };
  Game.prototype.setResearch = function (pid, t) {
    if (this.availableTechs(pid).indexOf(t) < 0) return false;
    this.s.players[pid].researching = t; return true;
  };
  Game.prototype.learn = function (pid, t) {
    var p = this.s.players[pid];
    p.techs[t] = 1;
    this.addLog(pid, "Discovered " + TECH[t].name + ".", "good");
    this.emit("tech", { pid: pid, tech: t });
  };

  // ---------- vision & contact ----------
  Game.prototype.updateVision = function (pid) {
    var s = this.s, p = s.players[pid], vis = new Uint8Array(s.W * s.H), grid = this.grid;
    for (var id in s.units) {
      var u = s.units[id];
      if (u.owner !== pid) continue;
      grid.forNear(u.idx, this.sight(u), function (t) { vis[t] = 1; });
    }
    for (var cid in s.cities) {
      var c = s.cities[cid];
      if (c.owner !== pid) continue;
      grid.forNear(c.idx, 3, function (t) { vis[t] = 1; });
    }
    for (var i = 0; i < vis.length; i++) if (vis[i]) p.explored[i] = 1;
    p.visible = vis;
    // Contact.
    for (var uid in s.units) { var o = s.units[uid]; if (o.owner !== pid && vis[o.idx]) this.meet(pid, o.owner); }
    for (var ccid in s.cities) { var oc = s.cities[ccid]; if (oc.owner !== pid && vis[oc.idx]) this.meet(pid, oc.owner); }
  };
  Game.prototype.meet = function (a, b) {
    var s = this.s;
    if (a === b || s.met[a][b]) return;
    s.met[a][b] = s.met[b][a] = true;
    this.addLog(a, "We have made contact with " + FA.the(s.players[b]) + ".");
    this.addLog(b, "We have made contact with " + FA.the(s.players[a]) + ".");
  };

  // ---------- diplomacy ----------
  Game.prototype.declareWar = function (a, b) {
    var s = this.s;
    if (a === b || s.war[a][b] || !s.players[b].alive) return false;
    s.war[a][b] = s.war[b][a] = true;
    s.peaceTurn[a][b] = s.peaceTurn[b][a] = s.turn; // reused as "war since"
    this.addLog(-1, FA.The(s.players[a]) + " declared war on " + FA.the(s.players[b]) + "!", "warn");
    this.emit("war", { a: a, b: b });
    return true;
  };
  Game.prototype.makePeace = function (a, b) {
    var s = this.s;
    if (!s.war[a][b]) return false;
    s.war[a][b] = s.war[b][a] = false;
    s.peaceTurn[a][b] = s.peaceTurn[b][a] = s.turn;
    this.addLog(-1, FA.The(s.players[a]) + " and " + FA.the(s.players[b]) + " signed a peace treaty.", "info");
    // Push units out of the other side's cities is unnecessary: units cannot be in foreign cities.
    return true;
  };
  Game.prototype.power = function (pid) {
    var s = this.s, pw = 0;
    for (var id in s.units) { var u = s.units[id]; if (u.owner === pid && this.isMil(u)) pw += U[u.type].str * (0.4 + 0.6 * u.hp / 100); }
    this.playerCities(pid).forEach(function (c) { pw += 4 + c.pop; });
    return pw;
  };
  // Will AI 'ai' accept peace with 'other'?
  Game.prototype.aiWantsPeace = function (ai, other) {
    var s = this.s;
    var since = s.turn - s.peaceTurn[ai][other];
    if (since < 8) return false;
    var ratio = this.power(ai) / Math.max(1, this.power(other));
    if (s.turn - s.players[ai].lastLostCity < 6) return true;
    if (ratio < 0.85) return true;
    if (ratio > 1.6) return false;
    return since > 20 && this.rand() < 0.5;
  };

  // ---------- scoring & victory ----------
  Game.prototype.score = function (pid) {
    var s = this.s, sc = 0, self = this;
    this.playerCities(pid).forEach(function (c) { sc += 10 + c.pop * 4 + Object.keys(c.bld).length * 2; });
    sc += Object.keys(s.players[pid].techs).length * 6;
    s.tiles.forEach(function (t) { if (t.owner === pid) sc += 0.5; });
    if (s.players[pid].launched) sc += 500;
    return Math.round(sc);
  };
  Game.prototype.checkVictory = function () {
    var s = this.s;
    if (s.winner !== null) return;
    if (s.launchBy !== null && s.launchBy !== undefined) return this.win(s.launchBy, "science");
    var alive = s.players.filter(function (p) { return p.alive; });
    var human = s.players.filter(function (p) { return p.human; })[0];
    if (human && !human.alive) return this.win(alive.length ? this.leader() : -1, "defeat");
    if (alive.length === 1) return this.win(alive[0].id, "domination");
    // Holding every original capital.
    for (var i = 0; i < alive.length; i++) {
      var pid = alive[i].id, all = true, any = false;
      for (var q in s.capitals) {
        var c = s.cities[s.capitals[q]];
        if (+q === pid) continue;
        any = true;
        if (c && c.owner !== pid) { all = false; break; }
      }
      if (any && all && Object.keys(s.capitals).length === s.players.length) return this.win(pid, "domination");
    }
    if (s.turn > FA.CONFIG.maxTurns) return this.win(this.leader(), "score");
  };
  Game.prototype.leader = function () {
    var best = -1, bs = -1, s = this.s;
    for (var i = 0; i < s.players.length; i++) if (s.players[i].alive) { var sc = this.score(i); if (sc > bs) { bs = sc; best = i; } }
    return best;
  };
  Game.prototype.win = function (pid, type) {
    var s = this.s;
    if (s.winner !== null) return;
    s.winner = pid; s.winType = type;
    this.emit("gameOver", { winner: pid, type: type });
  };

  // ---------- turn flow ----------
  Game.prototype.beginPlayerTurn = function (pid) {
    var s = this.s, p = s.players[pid], self = this;
    if (!p.alive) return;
    // Units: heal, reset, finish work.
    this.playerUnits(pid).forEach(function (u) {
      if (!u.acted && u.hp < 100) {
        var t = s.tiles[u.idx], h = t.city >= 0 && s.cities[t.city].owner === pid ? 25 : t.owner === pid ? 15 : t.owner < 0 ? 10 : 5;
        u.hp = Math.min(100, u.hp + h);
      }
      u.mp = U[u.type].moves; u.acted = false; u.attacked = false;
      if (u.work) {
        u.mp = 0;
        if (--u.work.left <= 0) {
          var kind = u.work.k;
          if (self.improvementFor(u.idx, pid).indexOf(kind) >= 0) {
            s.tiles[u.idx].imp = kind;
            if (p.human) self.addLog(pid, IMP[kind].name + " completed.");
          }
          u.work = null; u.mp = U[u.type].moves;
        }
      }
    });
    // Cities.
    var gold = 0, sci = 0, upkeep = 0, grew = false;
    this.playerCities(pid).forEach(function (c) {
      c.shot = false; c.bought = false;
      c.hp = Math.min(self.cityMaxHp(c), c.hp + 20);
      var y = self.cityYields(c);
      c.food += y.food;
      var need = self.growthNeed(c);
      if (c.food >= need) {
        c.pop++; c.food = c.bld.granary ? Math.round(need * 0.25) : 0; grew = true;
        if (p.human) self.addLog(pid, c.name + " grew to size " + c.pop + ".");
      } else if (c.food < 0) {
        if (c.pop > 1) { c.pop--; c.food = 0; grew = true; self.addLog(pid, c.name + " is starving!", "bad"); }
        else c.food = 0;
      }
      if (c.build && c.build.k === "wealth") {
        gold += Math.floor(y.prod / 2);
      } else if (c.build && c.build.k === "research") {
        sci += Math.floor(y.prod / 2);
      } else if (c.build) {
        c.prod += y.prod;
        if (c.prod >= self.itemCost(c.build)) self.completeItem(c);
      } else {
        c.prod += y.prod; // stockpile carries over
        c.prod = Math.min(c.prod, 120);
      }
      gold += y.gold; sci += y.sci;
      for (var b in c.bld) upkeep += B[b].upkeep || 0;
    });
    var cities = this.playerCities(pid).length, units = this.playerUnits(pid);
    upkeep += Math.max(0, units.length - (3 + cities * 2));
    p.gold += gold - upkeep;
    p.lastIncome = gold - upkeep; p.lastSci = sci;
    if (p.gold < 0) {
      var victim = units.filter(function (u) { return u.type !== "settler"; }).sort(function (a, b) { return U[a.type].str - U[b.type].str; })[0];
      if (victim) { this.addLog(pid, "Bankrupt! A " + U[victim.type].name + " was disbanded.", "bad"); this.removeUnit(victim); }
      p.gold = 0;
    }
    // Research.
    p.bulbs += sci;
    if (!p.researching && !p.human) this.aiPickTech && this.aiPickTech(pid);
    while (p.researching && p.bulbs >= this.techCost(pid, p.researching)) {
      p.bulbs -= this.techCost(pid, p.researching);
      this.learn(pid, p.researching);
      p.researching = null;
      if (!p.human && this.aiPickTech) this.aiPickTech(pid);
    }
    if (grew || s.turn % 5 === 0) this.updateTerritory();
    this.updateVision(pid);
    // Continue multi-turn moves.
    this.playerUnits(pid).forEach(function (u) { if (u.path && s.units[u.id]) self.continuePath(u); });
  };

  Game.prototype.endPlayerTurn = function (pid) {
    var self = this;
    this.playerCities(pid).forEach(function (c) { self.cityBombard(c); });
    this.playerUnits(pid).forEach(function (u) {
      if (!u.acted && self.isMil(u) && !u.path && u.sleep) u.fort = true;
    });
  };

  // Called when the human ends their turn: run all AIs, then start the next turn.
  Game.prototype.endTurn = function () {
    var s = this.s;
    if (s.winner !== null) return;
    this.endPlayerTurn(0);
    for (var i = 1; i < s.players.length; i++) {
      if (!s.players[i].alive) continue;
      this.beginPlayerTurn(i);
      if (s.winner !== null) return;
      if (this.aiPlay) this.aiPlay(i);
      this.endPlayerTurn(i);
      if (s.winner !== null) return;
    }
    s.turn++;
    this.checkVictory();
    if (s.winner !== null) return;
    if (!s.players[0].human) { this.beginPlayerTurn(0); if (this.aiPlay) this.aiPlay(0); return; }
    this.beginPlayerTurn(0);
    this.emit("turn", { turn: s.turn });
  };

  // Units of the human that still need orders.
  Game.prototype.idleUnits = function (pid) {
    return this.playerUnits(pid).filter(function (u) { return u.mp > 0 && !u.fort && !u.sleep && !u.work && !(u.path && u.path.length); });
  };

  return Game;
})();

if (typeof module !== "undefined") module.exports = FA;
