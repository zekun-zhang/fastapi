// Frontier: America — computer opponents. Extends FA.Game.prototype.
(function () {
  var P = FA.Game.prototype, U = FA.UNITS, B = FA.BUILDINGS, TECH = FA.TECHS, T = FA.TERRAIN;

  var TECH_W = {
    pottery: 3, mining: 3, bronze: 3, writing: 3, archery: 2, husbandry: 2, masonry: 2, sailing: 1.5,
    currency: 2.5, mathematics: 2, iron: 2, education: 3, engineering: 2, gunpowder: 2.5, banking: 2,
    metallurgy: 2, medicine: 1.5, industrialization: 3, militaryscience: 2, railroad: 2, rifling: 2.5,
    economics: 2, electricity: 2.5, combustion: 2.5, computers: 3, rocketry: 4,
  };
  var BLD_ORDER = ["granary", "library", "walls", "market", "workshop", "harbor", "barracks", "university", "bank",
    "castle", "factory", "railyard", "hospital", "stock", "powerplant", "lab"];

  P.aiPickTech = function (pid) {
    var av = this.availableTechs(pid), best = null, bv = -1, self = this, p = this.s.players[pid];
    var atWar = this.s.war[pid].some(function (w) { return w; });
    av.forEach(function (t) {
      var w = (TECH_W[t] || 1) / Math.sqrt(self.techCost(pid, t) + 10);
      var mil = Object.keys(U).some(function (k) { return U[k].tech === t && U[k].cls !== "civilian"; });
      if (mil) w *= atWar ? 1.6 : (0.7 + p.aggr * 0.6);
      w *= 0.8 + self.rand() * 0.4;
      if (w > bv) { bv = w; best = t; }
    });
    p.researching = best;
  };

  P.aiMilCount = function (pid) { var self = this; return this.playerUnits(pid).filter(function (u) { return self.isMil(u) && U[u.type].cls !== "recon"; }).length; };

  P.aiBestUnit = function (c, role) {
    var opts = this.buildOptions(c).filter(function (o) { return o.k === "unit" && U[o.id].cls !== "civilian" && U[o.id].cls !== "recon"; });
    var best = null, bv = -1;
    opts.forEach(function (o) {
      var d = U[o.id], v;
      if (role === "defend") v = (d.cls === "melee" ? d.str * 1.2 : d.cls === "ranged" ? (d.rstr + d.str) * 0.8 : d.str * 0.7);
      else if (role === "siege") v = d.cls === "siege" ? d.rstr * 1.4 : d.cls === "ranged" ? d.rstr : d.str * 0.6;
      else v = d.cls === "mounted" ? d.str * 1.15 : d.cls === "melee" ? d.str : (d.rstr || d.str) * 0.8;
      v = v / Math.pow(d.cost, 0.35);
      if (v > bv) { bv = v; best = o; }
    });
    return best;
  };

  P.aiChooseBuild = function (c) {
    var s = this.s, pid = c.owner, p = s.players[pid], self = this;
    var cities = this.playerCities(pid), units = this.playerUnits(pid);
    var settlers = units.filter(function (u) { return u.type === "settler"; }).length +
      cities.filter(function (x) { return x !== c && x.build && x.build.id === "settler"; }).length;
    var workers = units.filter(function (u) { return u.type === "worker"; }).length +
      cities.filter(function (x) { return x !== c && x.build && x.build.id === "worker"; }).length;
    var mil = this.aiMilCount(pid);
    var atWar = s.war[pid].some(function (w, j) { return w && s.players[j].alive; });
    var garrison = this.milAt(c.idx);
    var opts = this.buildOptions(c), has = function (k, id) { return opts.some(function (o) { return o.k === k && o.id === id; }); };

    if (has("proj", "launch")) return { k: "proj", id: "launch" };
    if (!garrison && !units.some(function (u) { return self.isMil(u) && u.aiHome === c.id; })) {
      var dfd = this.aiBestUnit(c, "defend"); if (dfd) return dfd;
    }
    var threat = this.aiThreat(c);
    if (threat > 0) {
      if (!c.bld.walls && has("bld", "walls") && c.hp > 100) return { k: "bld", id: "walls" };
      return this.aiBestUnit(c, this.rand() < 0.3 ? "siege" : "defend") || { k: "unit", id: "warrior" };
    }
    var targetCities = 4 + Math.round(4 * (1 - p.aggr)) + (s.turn > 120 ? 2 : 0);
    if (cities.length + settlers < targetCities && settlers < 2 && c.pop >= 2 && this.aiHasSite(pid, c.idx) && (c.pop >= 3 || cities.length < 3)) return { k: "unit", id: "settler" };
    if (workers < Math.ceil(cities.length * 0.7) && workers < 8) return { k: "unit", id: "worker" };
    var milTarget = cities.length * (1 + p.aggr) + (atWar ? cities.length * 1.5 + 2 : 0) + (s.turn > 150 ? cities.length : 0);
    var milCap = cities.length * 3 + (atWar ? 6 : 0);
    if (mil < Math.min(milTarget, milCap) && (atWar || this.rand() < 0.55)) {
      var role = atWar && this.rand() < 0.35 ? "siege" : "attack";
      var u = this.aiBestUnit(c, role); if (u) return u;
    }
    for (var i = 0; i < BLD_ORDER.length; i++) if (has("bld", BLD_ORDER[i])) {
      if (BLD_ORDER[i] === "walls" && !atWar && s.turn < 60) continue;
      if (BLD_ORDER[i] === "barracks" && p.aggr < 0.6) continue;
      return { k: "bld", id: BLD_ORDER[i] };
    }
    if (mil < cities.length * 3 + (atWar ? 4 : 0)) { var fb = this.aiBestUnit(c, "attack"); if (fb) return fb; }
    return p.gold > 150 && has("research", "research") ? { k: "research", id: "research" } : { k: "wealth", id: "wealth" };
  };

  // Enemy military strength near a city.
  P.aiThreat = function (c) {
    var self = this, t = 0;
    this.grid.forNear(c.idx, 3, function (x) {
      var m = self.milAt(x);
      if (m && self.atWar(c.owner, m.owner)) t += U[m.type].str;
    });
    return t;
  };

  P.aiHasSite = function (pid, from) {
    return this.aiFindSite(pid, from, true) >= 0;
  };

  // Best city site near 'from'. Cached per player per turn.
  P.aiFindSite = function (pid, from, quick, exclude) {
    var s = this.s, self = this;
    this._siteCache = this._siteCache || {};
    var key = pid + ":" + s.turn;
    if (!this._siteCache[key]) {
      var list = [];
      var probe = { type: "settler", owner: pid };
      for (var i = 0; i < s.tiles.length; i++) {
        if (!this.passable(i) || !this.canFound(probe, i)) continue;
        var t = s.tiles[i];
        if (t.owner >= 0 && t.owner !== pid) continue;
        if (this.at[i].some(function (id) { return s.units[id].owner !== pid; })) continue;
        list.push({ i: i, sc: this.siteScore(i, pid) });
      }
      this._siteCache = {}; this._siteCache[key] = list;
    }
    var best = -1, bv = -1e9;
    this._siteCache[key].forEach(function (o) {
      if (exclude && exclude[o.i]) return;
      var d = self.grid.dist(from, o.i);
      if (d > 14) return;
      var v = o.sc - d * 2.2;
      if (v > bv) { bv = v; best = o.i; }
    });
    return bv > 25 ? best : -1;
  };

  P.aiPlay = function (pid) {
    var s = this.s, p = s.players[pid], self = this;
    if (!p.alive || s.winner !== null) return;
    if (!p.researching) this.aiPickTech(pid);
    this.aiDiplomacy(pid);
    // Units first, then production (so new garrisons are counted next turn).
    var units = this.playerUnits(pid).sort(function (a, b) { return (U[b.type].range || 0) - (U[a.type].range || 0); });
    var claimed = {};
    units.forEach(function (u) {
      if (!s.units[u.id] || s.winner !== null) return;
      try {
        if (u.type === "settler") self.aiSettler(u, claimed);
        else if (u.type === "worker") self.aiWorker(u, claimed);
        else self.aiMilitary(u);
      } catch (e) {
        if (typeof console !== "undefined") console.error("AI unit error", e);
      }
    });
    this.playerCities(pid).forEach(function (c) {
      if (!c.build || c.build.k === "wealth" || c.build.k === "research" || (c.build.k === "unit" && self.rand() < 0.5) || !self.canBuild(c, c.build)) {
        var b = self.aiChooseBuild(c);
        if (b) self.setBuild(c, b);
      }
      // Rush-buy when rich.
      if (c.build && p.gold > 250 && self.buyCost(c) < p.gold * 0.5) self.buy(c);
      else if (c.build && self.aiThreat(c) > 0 && self.buyCost(c) < p.gold && c.build.k === "unit") self.buy(c);
    });
  };

  P.aiSettler = function (u, claimed) {
    var s = this.s, pid = u.owner;
    u.aiAge = (u.aiAge || 0) + 1;
    if (!this.playerCities(pid).length) {
      if (this.canFound(u)) { this.foundCity(u); return; }
    }
    if (u.aiTarget !== undefined && u.idx === u.aiTarget && this.canFound(u)) { this.foundCity(u); return; }
    if (u.aiTarget === undefined || !this.canFound(u, u.aiTarget) || u.aiAge % 6 === 0) {
      u.aiTarget = this.aiFindSite(pid, u.idx, false, claimed);
      if (u.aiTarget < 0) {
        if (this.canFound(u) && u.aiAge > 3) { this.foundCity(u); return; }
        u.aiTarget = undefined;
        if (u.aiAge > 20) { this.removeUnit(u); }
        return;
      }
    }
    claimed[u.aiTarget] = 1;
    if (u.idx === u.aiTarget) { if (this.canFound(u)) this.foundCity(u); return; }
    if (!this.moveTo(u, u.aiTarget)) {
      u.aiTarget = undefined;
      if (this.canFound(u) && u.aiAge > 8) this.foundCity(u);
    }
    if (s.units[u.id] && u.idx === u.aiTarget && u.mp > 0 && this.canFound(u)) this.foundCity(u);
  };

  P.aiWorker = function (u, claimed) {
    var s = this.s, pid = u.owner, self = this;
    if (u.work) return;
    var here = this.improvementFor(u.idx, pid);
    if (here.length && s.tiles[u.idx].owner === pid && !s.tiles[u.idx].imp) { this.startWork(u, here[0]); return; }
    var best = -1, bv = -1e9;
    this.playerCities(pid).forEach(function (c) {
      var y = c._y || self.cityYields(c);
      y.worked.forEach(function (t) {
        if (claimed[t] || s.tiles[t].imp) return;
        var opts = self.improvementFor(t, pid);
        if (!opts.length) return;
        if (self.at[t].some(function (id) { return s.units[id].owner === pid && s.units[id].type === "worker"; }) && t !== u.idx) return;
        var v = 10 - self.grid.dist(u.idx, t) + (s.tiles[t].res ? 4 : 0);
        if (v > bv) { bv = v; best = t; }
      });
    });
    if (best < 0) {
      // Improve any owned tile.
      for (var i = 0; i < s.tiles.length && best < 0; i++) {
        if (s.tiles[i].owner === pid && !s.tiles[i].imp && !claimed[i] && this.improvementFor(i, pid).length && this.grid.dist(u.idx, i) < 8) best = i;
      }
    }
    if (best < 0) { u.fort = true; return; }
    claimed[best] = 1;
    if (u.idx === best) { this.startWork(u, this.improvementFor(best, pid)[0]); return; }
    this.moveTo(u, best);
    if (s.units[u.id] && u.idx === best && u.mp > 0) this.startWork(u, this.improvementFor(best, pid)[0]);
  };

  P.aiNearestCity = function (pid, idx, filter) {
    var best = null, bd = 1e9, self = this;
    for (var id in this.s.cities) {
      var c = this.s.cities[id];
      if (filter ? !filter(c) : c.owner !== pid) continue;
      var d = self.grid.dist(idx, c.idx);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  };

  P.aiMilitary = function (u) {
    var s = this.s, pid = u.owner, self = this, d = U[u.type];
    if (!s.units[u.id] || u.mp <= 0) return;
    var enemies = s.war[pid].map(function (w, j) { return w && s.players[j].alive ? j : -1; }).filter(function (j) { return j >= 0; });

    // 1. Attack anything worthwhile in reach.
    var tryAttack = function () {
      if (!s.units[u.id] || u.mp <= 0 || u.attacked) return false;
      var best = null, bv = 0;
      var R = d.range || 1;
      self.grid.forNear(u.idx, Math.min(3, d.range ? R : 2), function (t, dist) {
        if (!self.attackTarget(u, t)) return;
        var pr = self.predict(u, t); if (!pr) return;
        var v;
        if (pr.tgt.city) {
          var c = pr.tgt.city;
          if (!d.range && pr.dDef < c.hp && pr.dAtk >= u.hp - 15) return;
          v = pr.dDef * (d.vsCity ? 1.5 : 1) + (pr.dDef >= c.hp && !d.range ? 200 : 0) - pr.dAtk * 0.8;
        } else {
          var tu = pr.tgt.unit;
          if (!d.range && pr.dAtk >= u.hp - 10) return;
          v = pr.dDef + (pr.dDef >= tu.hp ? 60 : 0) - pr.dAtk * 0.9;
        }
        if (dist > R) {
          // Needs to step closer first (melee only, dist 2).
          if (d.range || u.mp < 2) return;
          v -= 10;
        }
        if (v > bv) { bv = v; best = t; }
      });
      if (best === null) return false;
      if (self.grid.dist(u.idx, best) <= R) return self.attack(u, best);
      // Move adjacent then attack.
      var ns = self.grid.neighbors(best).filter(function (n) { return self.grid.isAdj(n, u.idx) && self.canEnter(u, n); });
      if (!ns.length) return false;
      self.step(u, ns[0]);
      if (s.units[u.id] && u.mp > 0) return self.attack(u, best);
      return false;
    };
    if (enemies.length && tryAttack()) { if (!s.units[u.id]) return; if (U[u.type].cls === "mounted") tryAttack(); return; }

    var home = this.aiNearestCity(pid, u.idx);
    // 2. Wounded: retreat and heal.
    if (u.hp < 45 && home) {
      if (u.idx === home.idx) { u.fort = true; return; }
      if (this.canEnter(u, home.idx)) { this.moveTo(u, home.idx); return; }
      u.fort = true; return;
    }

    // 3. Garrison duty.
    var cities = this.playerCities(pid);
    var here = this.cityAt(u.idx);
    if (here && here.owner === pid) {
      var defenders = 1 + (this.aiThreat(here) > 0 ? 1 : 0);
      if (u.aiRole === "garrison" || defenders > 0 && !this.aiArmy(u)) { u.aiRole = "garrison"; u.aiHome = here.id; u.fort = true; return; }
    }
    if (U[u.type].cls === "recon") return this.aiExplore(u);
    var needy = null, nd = 1e9;
    cities.forEach(function (c) {
      if (self.milAt(c.idx)) return;
      var enroute = self.playerUnits(pid).some(function (o) { return o !== u && o.aiHome === c.id && o.aiRole === "garrison"; });
      if (enroute) return;
      var dist = self.grid.dist(u.idx, c.idx);
      if (dist < nd) { nd = dist; needy = c; }
    });
    if (needy && d.cls !== "siege" && (u.aiRole !== "army" || nd < 4)) {
      u.aiRole = "garrison"; u.aiHome = needy.id;
      if (this.moveTo(u, needy.idx) || u.idx === needy.idx) return;
    }
    if (u.aiRole === "garrison" && u.aiHome && s.cities[u.aiHome] && s.cities[u.aiHome].owner === pid) {
      var hc = s.cities[u.aiHome];
      if (u.idx !== hc.idx) { if (!this.moveTo(u, hc.idx)) u.aiRole = "army"; }
      else u.fort = true;
      return;
    }

    // 4. Offensive.
    u.aiRole = "army";
    if (enemies.length) {
      var target = this.aiWarTarget(pid, u.idx, enemies);
      if (target) {
        var dist = this.grid.dist(u.idx, target.idx);
        if (dist <= 2) { if (!tryAttack()) u.fort = true; return; }
        // Move to a tile adjacent to the target.
        var goal = this.aiApproach(u, target.idx);
        if (goal >= 0 && this.moveTo(u, goal)) { if (s.units[u.id]) tryAttack(); return; }
      }
    }
    // 5. Peacetime: hold near a border city.
    if (home && u.idx !== home.idx) {
      var spots = this.grid.range(home.idx, 2).filter(function (t) { return self.canEnter(u, t) && s.tiles[t].owner === pid; });
      if (spots.length && this.grid.dist(u.idx, home.idx) > 2) { this.moveTo(u, spots[(self.rand() * spots.length) | 0]); return; }
    }
    if (!enemies.length && this.rand() < 0.2) return this.aiExplore(u);
    u.fort = true;
  };

  P.aiArmy = function (u) { return u.aiRole === "army"; };

  P.aiApproach = function (u, idx) {
    var self = this, best = -1, bd = 1e9;
    this.grid.range(idx, 2).forEach(function (t) {
      if (t === idx || !self.canEnter(u, t)) return;
      var d = self.grid.dist(u.idx, t) + (self.grid.dist(t, idx) === 1 ? 0 : 1.5);
      if (U[u.type].range && self.grid.dist(t, idx) === 2) d -= 1;
      if (d < bd) { bd = d; best = t; }
    });
    return best;
  };

  P.aiWarTarget = function (pid, from, enemies) {
    var s = this.s, best = null, bv = 1e9, self = this;
    for (var id in s.cities) {
      var c = s.cities[id];
      if (enemies.indexOf(c.owner) < 0) continue;
      var dd = self.grid.dist(from, c.idx);
      var v = dd + c.hp / 40 + self.cityStr(c) / 10;
      if (v < bv) { bv = v; best = c; }
    }
    return best;
  };

  P.aiExplore = function (u) {
    var s = this.s, ex = s.players[u.owner].explored, best = -1, bd = 1e9, self = this;
    var tries = 0;
    for (var i = 0; i < s.tiles.length; i++) {
      if (ex[i] || !this.passable(i)) continue;
      var d = this.grid.dist(u.idx, i) + this.rand() * 3;
      if (d < bd) { bd = d; best = i; }
    }
    // Head to a known tile next to the unknown one.
    if (best >= 0) {
      var near = this.grid.range(best, 2).filter(function (t) { return ex[t] && self.canEnter(u, t); });
      near.sort(function (a, b) { return self.grid.dist(u.idx, a) - self.grid.dist(u.idx, b); });
      for (var k = 0; k < near.length && tries < 3; k++, tries++) if (this.moveTo(u, near[k])) return;
    }
    u.fort = true;
  };

  P.aiDiplomacy = function (pid) {
    var s = this.s, p = s.players[pid], self = this;
    var wars = s.war[pid].filter(function (w, j) { return w && s.players[j].alive; }).length;
    for (var j = 0; j < s.players.length; j++) {
      if (j === pid || !s.players[j].alive || !s.met[pid][j]) continue;
      if (s.war[pid][j]) {
        if (this.aiWantsPeace(pid, j)) {
          if (s.players[j].human) {
            if (!s.proposals.some(function (x) { return x.from === pid; }) && this.rand() < 0.25) {
              s.proposals.push({ from: pid, turn: s.turn });
            }
          } else if (this.aiWantsPeace(j, pid)) this.makePeace(pid, j);
        }
      } else {
        if (s.turn < 35 || wars >= 1) continue;
        if (s.turn - s.peaceTurn[pid][j] < 20) continue;
        var ratio = this.power(pid) / Math.max(1, this.power(j));
        var cap = this.playerCities(pid).filter(function (c) { return c.capital; })[0];
        var near = this.aiNearestCity(pid, cap ? cap.idx : 0, function (c) { return c.owner === j; });
        if (!cap || !near || this.grid.dist(cap.idx, near.idx) > 22) continue;
        var chance = p.aggr * 0.03 * (s.players[j].human ? (0.6 + 0.4 * (this.mult(pid))) : 1);
        if (ratio > 1.35 && this.rand() < chance) { this.declareWar(pid, j); wars++; }
      }
    }
  };
})();
