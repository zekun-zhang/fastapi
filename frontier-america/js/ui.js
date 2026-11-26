// Frontier: America — DOM interface. Talks to FA.Game and FA.Renderer.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.UI = (function () {
  var U = FA.UNITS, B = FA.BUILDINGS, TECH = FA.TECHS, T = FA.TERRAIN, RES = FA.RESOURCES, IMP = FA.IMPROVEMENTS;
  var $ = function (id) { return document.getElementById(id); };
  var SAVE_KEY = "frontier-america-save-v1";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function UI(renderer) {
    this.r = renderer;
    this.st = { viewer: 0, sel: null, reach: null, targets: null, path: null, hover: -1, city: null, reveal: false };
    this.dirty = true;
    this.feedItems = [];
  }

  UI.prototype.bindGame = function (game) {
    var self = this;
    this.g = game;
    this.r.attach(game);
    game.on(function (type, d) { self.onEvent(type, d); });
    this.st.sel = null; this.st.city = null;
    this.closeModal();
    this.refresh();
  };

  UI.prototype.onEvent = function (type, d) {
    var s = this.g.s;
    if (type === "log" && (d.p === this.st.viewer || d.p === -1)) this.feed(d.m, d.k);
    if (type === "combat") {
      var vis = s.players[this.st.viewer].visible;
      if (vis && (vis[d.at] || vis[d.from])) {
        this.r.floatText(d.at, "-" + d.dDef, "#ff8b80");
        if (d.dAtk) this.r.floatText(d.from, "-" + d.dAtk, "#ffd27a");
      }
    }
    if (type === "gameOver") { var self = this; setTimeout(function () { self.showGameOver(); }, 400); }
    this.dirty = true;
  };

  UI.prototype.feed = function (msg, kind) {
    var box = $("feed"), el = document.createElement("div");
    el.className = "fe " + (kind || "info"); el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add("fade"); }, 5200);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 6000);
  };

  // ---------- top bar ----------
  UI.prototype.refresh = function () {
    var g = this.g; if (!g) return;
    var s = g.s, me = this.st.viewer, p = s.players[me];
    $("civName").textContent = p.name;
    $("civSwatch").style.background = p.color;
    $("turnVal").textContent = s.turn;
    $("yearVal").textContent = g.yearStr();
    $("goldVal").textContent = p.gold;
    var inc = this.income(me);
    $("goldInc").textContent = (inc >= 0 ? "+" : "") + inc;
    $("goldInc").classList.toggle("neg", inc < 0);
    var sci = this.science(me);
    $("sciVal").textContent = "+" + sci;
    var rb = $("researchBtn");
    if (p.researching) {
      var cost = g.techCost(me, p.researching), turns = sci > 0 ? Math.max(1, Math.ceil((cost - p.bulbs) / sci)) : "∞";
      $("researchName").textContent = TECH[p.researching].name + " · " + turns + (turns === 1 ? " turn" : " turns");
      $("researchBar").style.width = Math.min(100, p.bulbs / cost * 100) + "%";
      rb.classList.remove("needs");
    } else {
      var av = g.availableTechs(me).length;
      $("researchName").textContent = av ? "Choose a technology" : "All technologies known";
      $("researchBar").style.width = "0%";
      rb.classList.toggle("needs", av > 0);
    }
    var idle = g.idleUnits(me).length;
    var eb = $("endTurn");
    eb.textContent = idle ? "Next Unit (" + idle + ")" : "End Turn";
    eb.classList.toggle("waiting", idle > 0);
    eb.title = idle ? "Select the next unit that needs orders (N). Shift+Enter ends the turn." : "End your turn (Enter)";
    this.renderUnitPanel();
    if (this.st.city !== null) this.renderCityPanel();
    this.dirty = true;
  };

  UI.prototype.income = function (pid) {
    var g = this.g, gold = 0, upkeep = 0;
    g.playerCities(pid).forEach(function (c) {
      var y = g.cityYields(c);
      gold += y.gold + (c.build && c.build.k === "wealth" ? Math.floor(y.prod / 2) : 0);
      for (var b in c.bld) upkeep += B[b].upkeep || 0;
    });
    upkeep += Math.max(0, g.playerUnits(pid).length - (3 + g.playerCities(pid).length * 2));
    return gold - upkeep;
  };
  UI.prototype.science = function (pid) {
    var g = this.g, sci = 0;
    g.playerCities(pid).forEach(function (c) {
      var y = c._y || g.cityYields(c);
      sci += y.sci + (c.build && c.build.k === "research" ? Math.floor(y.prod / 2) : 0);
    });
    return sci;
  };

  // ---------- selection ----------
  UI.prototype.selUnit = function () { var id = this.st.sel; return id !== null ? this.g.s.units[id] || null : null; };

  UI.prototype.select = function (u, center) {
    var st = this.st;
    st.sel = u ? u.id : null; st.path = null;
    this.computeOverlays();
    if (u && center) this.r.centerOn(u.idx);
    this.renderUnitPanel();
    this.dirty = true;
  };

  UI.prototype.computeOverlays = function () {
    var u = this.selUnit(), st = this.st, g = this.g;
    st.reach = null; st.targets = null;
    if (!u || u.owner !== st.viewer) return;
    st.reach = g.reachable(u);
    var t = [];
    if (g.isMil(u) && !u.attacked && u.mp > 0) {
      var R = U[u.type].range || 1;
      g.grid.forNear(u.idx, Math.min(3, R), function (i) { if (g.canAttack(u, i)) t.push(i); });
    }
    st.targets = t;
  };

  UI.prototype.nextUnit = function () {
    var g = this.g, idle = g.idleUnits(this.st.viewer);
    if (!idle.length) { this.select(null); this.refresh(); return false; }
    var cur = this.selUnit(), k = cur ? idle.indexOf(cur) : -1;
    var nx = idle[(k + 1) % idle.length];
    if (nx === cur && idle.length === 1 && cur) { this.r.centerOn(cur.idx); return true; }
    this.select(nx, true);
    this.refresh();
    return true;
  };

  UI.prototype.afterAction = function () {
    var u = this.selUnit();
    if (this.g.s.winner !== null) { this.refresh(); return; }
    if (!u || u.mp <= 0 || u.fort || u.sleep || u.work) {
      if (!this.nextUnit()) this.select(null);
    } else this.computeOverlays();
    this.refresh();
  };

  // ---------- map input ----------
  UI.prototype.click = function (idx, alt) {
    if (idx < 0 || !this.g || this.g.s.winner !== null) return;
    var g = this.g, st = this.st, me = st.viewer, u = this.selUnit();
    var ownUnits = g.unitsAt(idx).filter(function (x) { return x.owner === me; });
    var city = g.cityAt(idx);
    if (u && u.owner === me && idx !== u.idx && !alt) {
      // Clicking another own unit of the same layer selects it instead of moving.
      var sameLayer = ownUnits.filter(function (x) { return g.isMil(x) === g.isMil(u); });
      if (sameLayer.length && !(city && city.owner === me && g.reachable(u)[idx] !== undefined)) { this.select(sameLayer[0]); this.refresh(); return; }
      this.order(u, idx);
      return;
    }
    if (u && alt && idx !== u.idx) { this.order(u, idx); return; }
    if (u && idx === u.idx) {
      // Cycle through stack, then open city.
      if (ownUnits.length > 1) { var nxt = ownUnits[(ownUnits.indexOf(u) + 1) % ownUnits.length]; if (nxt !== u) { this.select(nxt); return; } }
      if (city && city.owner === me) { this.openCity(city); return; }
      this.r.centerOn(u.idx); this.dirty = true; return;
    }
    if (city && city.owner === me) {
      if (ownUnits.length && g.idleUnits(me).indexOf(ownUnits[0]) >= 0) { this.select(ownUnits[0]); return; }
      this.openCity(city); return;
    }
    if (ownUnits.length) { this.select(ownUnits.filter(function (x) { return g.isMil(x); })[0] || ownUnits[0]); return; }
    this.select(null);
    if (city) this.feed(city.name + " — " + g.s.players[city.owner].name + ", size " + city.pop + ", strength " + Math.round(g.cityStr(city)) + ".");
  };

  UI.prototype.order = function (u, idx) {
    var g = this.g;
    if (g.attackTarget(u, idx) && g.canAttack(u, idx)) {
      g.attack(u, idx);
      this.afterAction(); return;
    }
    var ok = g.moveTo(u, idx);
    if (!ok && !u.path) {
      var tgt = g.attackTarget(u, idx);
      var other = g.milAt(idx) || g.cityAt(idx);
      if (!tgt && other && other.owner !== u.owner && !g.atWar(u.owner, other.owner)) this.feed("You are at peace with " + FA.the(g.s.players[other.owner]) + ". Declare war from Nations to attack.", "warn");
      else this.feed("No route to that tile.", "warn");
    }
    this.afterAction();
  };

  UI.prototype.hover = function (idx, sx, sy) {
    var st = this.st, g = this.g;
    if (!g) return;
    if (st.hover !== idx) {
      st.hover = idx;
      var u = this.selUnit();
      st.path = null; st.pathAttack = false;
      if (u && u.owner === st.viewer && idx >= 0 && idx !== u.idx && g.s.players[st.viewer].explored[idx]) {
        var p = g.findPath(u, idx, { attack: true, maxNodes: 2500 });
        if (p && p.length) {
          st.path = p; st.pathFrom = u.idx; st.pathAttack = !!g.attackTarget(u, idx);
          var mp = u.mp, turns = 1, full = U[u.type].moves;
          for (var k = 0; k < p.length; k++) {
            if (mp <= 0) { turns++; mp = full; }
            mp -= g.moveCost(u, p[k]) === Infinity ? 1 : g.moveCost(u, p[k]);
          }
          st.pathTurns = turns;
        }
      }
      this.dirty = true;
    }
    this.tip(idx, sx, sy);
  };

  UI.prototype.tip = function (idx, sx, sy) {
    var tip = $("tip"), g = this.g;
    if (idx < 0 || sx === undefined || !g.s.players[this.st.viewer].explored[idx]) { tip.hidden = true; return; }
    var t = g.s.tiles[idx], me = this.st.viewer, y = g.tileYield(idx, me), lines = [];
    var name = T[t.t].name + (t.river && !T[t.t].water ? " · River" : "");
    lines.push("<b>" + esc(name) + "</b>");
    if (!T[t.t].impassable) lines.push('<span class="ty">' + y.f + " food · " + y.p + " prod · " + y.g + " gold</span>");
    if (t.res && g.hasTech(me, RES[t.res].tech)) lines.push(esc(RES[t.res].name));
    if (t.imp) lines.push(esc(IMP[t.imp].name));
    if (t.owner >= 0) lines.push('<span style="color:' + g.s.players[t.owner].color + '">' + esc(g.s.players[t.owner].name) + "</span>");
    var vis = g.s.players[me].visible;
    if (vis && vis[idx]) g.unitsAt(idx).forEach(function (u) {
      lines.push(esc(g.s.players[u.owner].adj + " " + U[u.type].name) + ' <span class="ty">' + u.hp + "hp</span>");
    });
    var sel = this.selUnit();
    if (sel && sel.owner === me && g.canAttack(sel, idx)) {
      var pr = g.predict(sel, idx);
      if (pr) lines.push('<span style="color:#ffb0a8">Attack: deal ~' + pr.dDef + ", take ~" + pr.dAtk + "</span>");
    }
    tip.innerHTML = lines.join("<br>");
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    tip.style.left = Math.min(vw - w - 8, sx + 16) + "px";
    tip.style.top = Math.min(vh - h - 8, sy + 16) + "px";
  };

  // ---------- unit panel ----------
  UI.prototype.renderUnitPanel = function () {
    var el = $("unitPanel"), u = this.selUnit(), g = this.g;
    if (!u) { el.hidden = true; return; }
    var d = U[u.type], me = this.st.viewer, mine = u.owner === me, acts = [];
    if (mine) {
      if (u.type === "settler") acts.push(['found', "Found City", "B", g.canFound(u) && u.mp > 0]);
      if (u.type === "worker") {
        var opts = g.improvementFor(u.idx, me);
        opts.forEach(function (k) { acts.push(["work:" + k, "Build " + IMP[k].name, k === "farm" ? "I" : k === "mine" ? "M" : "", u.mp > 0 && !u.work]); });
        if (!opts.length) acts.push(["noop", "Nothing to build here", "", false]);
      }
      if (g.isMil(u)) acts.push(["fort", u.fort ? "Fortified" : "Fortify", "F", !u.fort]);
      else acts.push(["sleep", "Sleep", "F", !u.sleep]);
      acts.push(["skip", "Skip", "Space", true]);
      if (u.path) acts.push(["stop", "Cancel Move", "", true]);
      acts.push(["disband", "Disband", "", true]);
    }
    var hint = "";
    if (mine && u.type === "settler" && !g.canFound(u)) hint = "Cities need 3 empty tiles between them and cannot be founded in foreign land.";
    else if (mine && u.work) hint = "Building " + IMP[u.work.k].name + ": " + u.work.left + " turns left.";
    else if (mine && u.mp > 0) hint = "Click a tile to move. Red outlines are attack targets.";
    var html = '<div class="u-head"><div class="u-name">' + esc(d.name) + (u.vet ? " ★" : "") + '</div><div class="u-owner">' + esc(g.s.players[u.owner].adj) + "</div></div>";
    html += '<div class="u-stats">' +
      '<div><b>' + (d.str || "—") + "</b><span>Str</span></div>" +
      '<div><b>' + (d.rstr ? d.rstr + "/" + d.range : "—") + "</b><span>Ranged</span></div>" +
      '<div><b>' + Math.max(0, Math.round(u.mp * 10) / 10) + "/" + d.moves + "</b><span>Moves</span></div>" +
      '<div><b>' + u.hp + "</b><span>HP</span></div></div>";
    if (acts.length) {
      html += '<div class="actions">' + acts.map(function (a) {
        return '<button class="btn' + (a[0] === "found" ? " primary" : a[0] === "disband" ? " danger" : "") + '" data-act="' + a[0] + '"' + (a[3] ? "" : " disabled") + ">" + esc(a[1]) + (a[2] ? "<kbd>" + a[2] + "</kbd>" : "") + "</button>";
      }).join("") + "</div>";
    }
    if (hint) html += '<div class="hint">' + esc(hint) + "</div>";
    el.innerHTML = html;
    el.hidden = false;
    var self = this;
    el.querySelectorAll("[data-act]").forEach(function (b) { b.onclick = function () { self.unitAction(b.getAttribute("data-act")); }; });
  };

  UI.prototype.unitAction = function (act) {
    var u = this.selUnit(), g = this.g;
    if (!u || u.owner !== this.st.viewer) return;
    if (act === "found") {
      var c = g.foundCity(u);
      if (c) { this.st.sel = null; this.refresh(); this.openCity(c); if (!g.s.players[this.st.viewer].researching) this.showTech(); return; }
    } else if (act.indexOf("work:") === 0) { g.startWork(u, act.slice(5)); }
    else if (act === "fort") { u.fort = true; u.path = null; }
    else if (act === "sleep") { u.sleep = true; u.path = null; }
    else if (act === "skip") { this.skipped = this.skipped || {}; u.mp = 0; }
    else if (act === "stop") { u.path = null; }
    else if (act === "disband") { this.confirm("Disband this " + U[u.type].name + "?", "The unit is removed permanently.", "Disband", function () { g.removeUnit(u); this.st.sel = null; this.afterAction(); }.bind(this)); return; }
    this.afterAction();
  };

  // ---------- city panel ----------
  UI.prototype.openCity = function (c) {
    this.st.city = c.id; this.st.sel = null;
    this.computeOverlays();
    this.renderCityPanel(); this.renderUnitPanel();
    this.r.centerOn(c.idx);
    this.dirty = true;
  };
  UI.prototype.closeCity = function () { this.st.city = null; $("cityPanel").hidden = true; this.dirty = true; };

  UI.prototype.renderCityPanel = function () {
    var g = this.g, c = g.s.cities[this.st.city], el = $("cityPanel"), self = this;
    if (!c || c.owner !== this.st.viewer) { this.closeCity(); return; }
    var y = g.cityYields(c), need = g.growthNeed(c), me = this.st.viewer, p = g.s.players[me];
    var growT = y.food > 0 ? Math.ceil((need - c.food) / y.food) : null;
    var html = '<div class="c-head"><div><div class="c-name">' + (c.capital ? "★ " : "") + esc(c.name) + '</div><div class="c-sub">Size ' + c.pop +
      " · Strength " + Math.round(g.cityStr(c)) + " · HP " + c.hp + "/" + g.cityMaxHp(c) + '</div></div><button class="x" id="cityClose" aria-label="Close city">×</button></div>';
    html += '<div class="c-body">';
    html += '<div class="yields"><div class="y-food"><b>' + (y.food >= 0 ? "+" : "") + y.food + '</b><span>Food</span></div><div class="y-prod"><b>' + y.prod +
      '</b><span>Prod</span></div><div class="y-gold"><b>' + y.gold + '</b><span>Gold</span></div><div class="y-sci"><b>' + y.sci + "</b><span>Science</span></div></div>";
    html += '<div><div class="sec-title"><span>Growth</span><span class="num">' + c.food + "/" + need + (growT ? " · " + growT + " turns" : y.food < 0 ? " · starving" : " · stagnant") + "</span></div>" +
      '<div class="meter"><i style="width:' + Math.min(100, Math.max(0, c.food / need * 100)) + '%;background:#9be07a"></i></div></div>';
    var cost = c.build ? g.itemCost(c.build) : 0;
    var cur = c.build ? g.itemName(c.build) : "Nothing";
    var turns = c.build && isFinite(cost) ? Math.max(1, Math.ceil((cost - c.prod) / y.prod)) : null;
    var bc = g.buyCost(c);
    html += '<div class="build-now"><div class="row"><span class="lbl">Producing</span><span class="num">' + (turns ? turns + (turns === 1 ? " turn" : " turns") : c.build ? "+" + Math.floor(y.prod / 2) + (c.build.k === "research" ? " science" : " gold") : "") + "</span></div>" +
      '<div class="row"><b>' + esc(cur) + "</b>" + (isFinite(bc) ? '<button class="btn" id="buyBtn"' + (bc > p.gold || c.bought ? " disabled" : "") + ">Buy · " + bc + "g</button>" : "") + "</div>" +
      (c.build && isFinite(cost) ? '<div class="meter"><i style="width:' + Math.min(100, c.prod / cost * 100) + '%;background:#f0a35a"></i></div>' : "") + "</div>";
    var opts = g.buildOptions(c);
    var groups = { unit: [], bld: [], proj: [], wealth: [], research: [] };
    opts.forEach(function (o) { groups[o.k].push(o); });
    var row = function (o) {
      var oc = g.itemCost(o), t2 = isFinite(oc) ? Math.max(1, Math.ceil(Math.max(0, oc - (c.build && c.build.k === o.k ? c.prod : Math.floor(c.prod * 0.75))) / y.prod)) : null;
      var desc = "";
      if (o.k === "unit") { var d = U[o.id]; desc = d.cls === "civilian" ? (o.id === "settler" ? "Founds a new city. Costs 1 population." : "Builds farms, mines and ranches.") : "Strength " + d.str + (d.rstr ? " · Ranged " + d.rstr + " (range " + d.range + ")" : "") + " · Moves " + d.moves; }
      else if (o.k === "bld") desc = B[o.id].desc + (B[o.id].upkeep ? " · upkeep " + B[o.id].upkeep : "");
      else if (o.k === "proj") desc = FA.PROJECTS[o.id].desc;
      else desc = o.k === "research" ? "Convert half of production into science." : "Convert half of production into gold.";
      var on = c.build && c.build.k === o.k && c.build.id === o.id;
      return '<button class="opt' + (on ? " cur" : "") + '" data-k="' + o.k + '" data-id="' + o.id + '"><span class="on">' + esc(g.itemName(o)) + '</span><span class="ot">' + (t2 ? t2 + "t · " + oc : "") + '</span><span class="od">' + esc(desc) + "</span></button>";
    };
    if (groups.proj.length) html += '<div><div class="sec-title"><span>Project</span></div><div class="opts">' + groups.proj.map(row).join("") + "</div></div>";
    html += '<div><div class="sec-title"><span>Units</span></div><div class="opts">' + groups.unit.map(row).join("") + "</div></div>";
    if (groups.bld.length) html += '<div><div class="sec-title"><span>Buildings</span></div><div class="opts">' + groups.bld.map(row).join("") + "</div></div>";
    html += '<div><div class="sec-title"><span>Ongoing</span></div><div class="opts">' + groups.wealth.concat(groups.research).map(row).join("") + "</div></div>";
    var built = Object.keys(c.bld);
    html += '<div><div class="sec-title"><span>Built</span></div><div class="tags">' + (built.length ? built.map(function (b) { return '<span class="tag">' + esc(B[b].name) + "</span>"; }).join("") : '<span class="c-sub">Palace district only</span>') + "</div></div>";
    html += "</div>";
    el.innerHTML = html; el.hidden = false;
    $("cityClose").onclick = function () { self.closeCity(); };
    var bb = $("buyBtn"); if (bb) bb.onclick = function () { if (g.buy(c)) self.refresh(); };
    el.querySelectorAll(".opt").forEach(function (b) {
      b.onclick = function () { g.setBuild(c, { k: b.getAttribute("data-k"), id: b.getAttribute("data-id") }); self.refresh(); };
    });
  };

  // ---------- modals ----------
  UI.prototype.modal = function (html, cls, onClose) {
    var card = $("modalCard");
    card.className = "card " + (cls || "");
    card.innerHTML = html;
    $("modal").hidden = false;
    this.onModalClose = onClose || null;
    var f = card.querySelector("[autofocus], .btn.primary, button");
    if (f) f.focus();
    return card;
  };
  UI.prototype.closeModal = function () {
    $("modal").hidden = true; $("modalCard").innerHTML = "";
    var cb = this.onModalClose; this.onModalClose = null;
    if (cb) cb();
  };
  UI.prototype.modalOpen = function () { return !$("modal").hidden; };

  UI.prototype.confirm = function (title, text, okLabel, fn) {
    var self = this;
    var card = this.modal('<div class="m-pad"><h2>' + esc(title) + "</h2><p>" + esc(text) + '</p><div class="m-foot"><button class="btn" id="cNo">Cancel</button><button class="btn primary" id="cYes">' + esc(okLabel) + "</button></div></div>", "diplo");
    card.querySelector("#cNo").onclick = function () { self.closeModal(); };
    card.querySelector("#cYes").onclick = function () { self.closeModal(); fn(); };
  };

  UI.prototype.techUnlocks = function (t) {
    var out = [];
    for (var u in U) if (U[u].tech === t) out.push(U[u].name);
    for (var b in B) if (B[b].tech === t) out.push(B[b].name);
    for (var i in IMP) if (IMP[i].tech === t) out.push(IMP[i].name);
    for (var r in RES) if (RES[r].tech === t) out.push(RES[r].name + " yields");
    for (var p in FA.PROJECTS) if (FA.PROJECTS[p].tech === t) out.push(FA.PROJECTS[p].name);
    if (t === "railroad") out.push("+1 prod on mines");
    if (t === "electricity") out.push("+1 food on farms");
    return out;
  };

  UI.prototype.showTech = function () {
    var g = this.g, me = this.st.viewer, p = g.s.players[me], self = this;
    var av = g.availableTechs(me), cols = {}, pos = {};
    Object.keys(TECH).forEach(function (t) { var c = TECH[t].col; (cols[c] = cols[c] || []).push(t); });
    var CW = 156, RH = 66, maxRows = 0;
    Object.keys(cols).forEach(function (c) { cols[c].forEach(function (t, i) { pos[t] = [c * CW, i * RH]; }); maxRows = Math.max(maxRows, cols[c].length); });
    var W = (Object.keys(cols).length) * CW, H = maxRows * RH;
    var lines = "";
    Object.keys(TECH).forEach(function (t) {
      TECH[t].req.forEach(function (r) {
        var a = pos[r], b = pos[t], k = p.techs[r] ? "#3e7d58" : "#34466a";
        lines += '<path d="M' + (a[0] + 132) + "," + (a[1] + 25) + " C" + (a[0] + 144) + "," + (a[1] + 25) + " " + (b[0] - 12) + "," + (b[1] + 25) + " " + b[0] + "," + (b[1] + 25) + '" stroke="' + k + '" stroke-width="2" fill="none"/>';
      });
    });
    var nodes = Object.keys(TECH).map(function (t) {
      var known = p.techs[t], can = av.indexOf(t) >= 0, cur = p.researching === t;
      var cls = known ? "known" : cur ? "cur avail" : can ? "avail" : "locked";
      var cost = known ? "" : g.techCost(me, t);
      return '<button class="tech ' + cls + '" data-t="' + t + '" style="left:' + pos[t][0] + "px;top:" + pos[t][1] + 'px"' + (can ? "" : " tabindex=\"-1\"") + '><span class="tn">' + esc(TECH[t].name) +
        (cost ? ' <span class="num" style="color:var(--muted);font-weight:500">' + cost + "</span>" : "") + '</span><span class="tu">' + esc(self.techUnlocks(t).join(", ")) + "</span></button>";
    }).join("");
    var html = '<div class="m-pad" style="padding-bottom:6px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2>Technology</h2><button class="x" id="tClose" aria-label="Close">×</button></div>' +
      "<p>" + (p.researching ? "Researching " + esc(TECH[p.researching].name) + ". Pick another technology to switch; progress is kept." : "Choose what your scholars study next. Blue outlines are available now.") + " Era: " + esc(g.era(me)) + ".</p></div>" +
      '<div class="tree"><div class="tree-grid" style="width:' + W + "px;height:" + H + 'px"><svg width="' + W + '" height="' + H + '">' + lines + "</svg>" + nodes + "</div></div>";
    var card = this.modal(html, "techs");
    card.querySelector("#tClose").onclick = function () { self.closeModal(); };
    card.querySelectorAll(".tech.avail").forEach(function (b) {
      b.onclick = function () { g.setResearch(me, b.getAttribute("data-t")); self.closeModal(); self.refresh(); };
    });
    var curEl = card.querySelector(".tech.cur") || card.querySelector(".tech.avail");
    if (curEl) { var tree = card.querySelector(".tree"); tree.scrollLeft = Math.max(0, curEl.offsetLeft - 200); }
  };

  UI.prototype.showDiplo = function () {
    var g = this.g, s = g.s, me = this.st.viewer, self = this;
    var rows = s.players.map(function (p) {
      if (p.id === me) return "";
      var met = s.met[me][p.id];
      if (!met) return '<div class="nation"><span class="swatch" style="background:#334"></span><div><div class="nm">Unknown nation</div><div class="ns">Not yet contacted</div></div><span></span></div>';
      var war = s.war[me][p.id], cities = g.playerCities(p.id).length;
      var since = s.turn - s.peaceTurn[me][p.id];
      var act;
      if (!p.alive) act = '<span class="pill">Destroyed</span>';
      else if (war) act = '<button class="btn" data-peace="' + p.id + '">Propose Peace</button>';
      else act = '<button class="btn danger" data-war="' + p.id + '"' + (since < 10 ? " disabled title=\"A treaty was signed recently\"" : "") + ">Declare War</button>";
      return '<div class="nation"><span class="swatch" style="background:' + p.color + '"></span><div><div class="nm">' + esc(p.name) + ' <span class="pill ' + (war ? "war" : "peace") + '">' + (p.alive ? (war ? "At war" : "At peace") : "Gone") + "</span></div>" +
        '<div class="ns">' + cities + " cities · score " + g.score(p.id) + " · military " + Math.round(g.power(p.id)) + " · " + esc(g.era(p.id)) + " era</div></div>" + act + "</div>";
    }).join("");
    var mine = '<div class="ns" style="color:var(--muted);font:500 12px var(--f-num)">Your score ' + g.score(me) + " · military " + Math.round(g.power(me)) + "</div>";
    var card = this.modal('<div class="m-pad"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Nations</h2><button class="x" id="dClose" aria-label="Close">×</button></div>' + mine + "<div>" + rows + "</div></div>", "diplo");
    card.querySelector("#dClose").onclick = function () { self.closeModal(); };
    card.querySelectorAll("[data-war]").forEach(function (b) {
      b.onclick = function () {
        var j = +b.getAttribute("data-war");
        self.confirm("Declare war on " + FA.the(s.players[j]) + "?", "Their units and cities become valid targets, and they will fight back.", "Declare War", function () { g.declareWar(me, j); self.refresh(); self.showDiplo(); });
      };
    });
    card.querySelectorAll("[data-peace]").forEach(function (b) {
      b.onclick = function () {
        var j = +b.getAttribute("data-peace");
        if (g.aiWantsPeace(j, me)) { g.makePeace(me, j); self.feed(FA.The(s.players[j]) + " accepted peace.", "good"); }
        else self.feed(FA.The(s.players[j]) + " refused. They think they can still win.", "warn");
        self.refresh(); self.showDiplo();
      };
    });
  };

  UI.prototype.showProposal = function (prop, done) {
    var g = this.g, s = g.s, me = this.st.viewer, self = this, pl = s.players[prop.from];
    var card = this.modal('<div class="m-pad"><h2>Envoy from ' + esc(FA.the(pl)) + "</h2><p>" + esc(FA.The(pl)) + " ask for an end to the war. A treaty prevents either side from declaring war again for 10 turns.</p>" +
      '<div class="m-foot"><button class="btn" id="pNo">Refuse</button><button class="btn primary" id="pYes">Sign Peace</button></div></div>', "diplo", done);
    card.querySelector("#pNo").onclick = function () { self.closeModal(); };
    card.querySelector("#pYes").onclick = function () { g.makePeace(me, prop.from); self.closeModal(); };
  };

  UI.prototype.showMenu = function () {
    var self = this, has = !!storeGet(SAVE_KEY);
    var card = this.modal('<div class="m-pad"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Menu</h2><button class="x" id="mClose" aria-label="Close">×</button></div>' +
      "<p>The game autosaves in this browser at the start of every turn.</p>" +
      '<div class="m-foot" style="justify-content:flex-start"><button class="btn primary" id="mSave">Save Now</button><button class="btn" id="mLoad"' + (has ? "" : " disabled") + '>Load Save</button><button class="btn" id="mHelp">How to Play</button><button class="btn danger" id="mNew">New Game</button></div></div>', "diplo");
    card.querySelector("#mClose").onclick = function () { self.closeModal(); };
    card.querySelector("#mSave").onclick = function () { self.feed(self.save() ? "Game saved." : "Saving is blocked in this browser.", "info"); self.closeModal(); };
    card.querySelector("#mLoad").onclick = function () { self.closeModal(); self.loadSave(); };
    card.querySelector("#mHelp").onclick = function () { self.showHelp(); };
    card.querySelector("#mNew").onclick = function () { self.showStart(); };
  };

  UI.prototype.showHelp = function () {
    var self = this;
    var card = this.modal('<div class="m-pad"><h2>How to Play</h2>' +
      "<p><b>Goal.</b> Win by launching the Orbital Launch project (science), by holding every rival's original capital (domination), or by having the highest score when the turn limit is reached.</p>" +
      "<p><b>Moving.</b> Click a unit, then click a tile. A dashed line previews the route and the number of turns. Red outlines mark targets you can attack; the tooltip predicts the damage. Right-click moves without changing the selection.</p>" +
      "<p><b>Cities.</b> Settlers found cities, which take the name of the nearest real US city. Borders grow with population and age. Click a city to pick what it produces or buy it with gold.</p>" +
      "<p><b>Terrain.</b> Forests and hills cost 2 moves and give +25% defense. Mountains and water are impassable. Rivers add gold. Resources such as oil and coal yield only after the right technology.</p>" +
      "<p><b>Keys.</b> N next unit · Space skip · F fortify · B found city · I farm · M mine · T tech · D nations · Enter end turn · arrow keys pan · +/− zoom · Esc close.</p>" +
      '<div class="m-foot"><button class="btn primary" id="hOk">Back</button></div></div>', "diplo");
    card.querySelector("#hOk").onclick = function () { self.closeModal(); };
  };

  UI.prototype.showStart = function (first) {
    var self = this, chosen = this.lastFaction || "lakes";
    var facs = FA.FACTIONS.map(function (f) {
      var lon = (-f.start[0]).toFixed(1) + "°W", lat = f.start[1].toFixed(1) + "°N";
      return '<button class="fac' + (f.key === chosen ? " on" : "") + '" data-f="' + f.key + '"><span class="fn"><span class="swatch" style="background:' + f.color + '"></span>' + esc(f.name) + '</span><span class="fr num">' + lat + " " + lon + "</span></button>";
    }).join("");
    var hasSave = !!storeGet(SAVE_KEY);
    var html = '<div class="hero"><div class="coords">24.5°N – 49.4°N · 66.9°W – 124.8°W</div><h1>Frontier: America</h1>' +
      "<p>A turn-based strategy game on a hex map of the contiguous United States. The Rockies, the Great Plains, the Mississippi and the Great Lakes are all in place. Lead one nation from 4000 BC to the space age.</p></div>" +
      '<div class="m-pad"><div><h3>Choose your nation</h3><div class="factions">' + facs + "</div></div>" +
      '<div class="opts-row">' +
      '<label class="field"><span class="lbl">Rivals</span><select id="sCivs">' + [2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<option value="' + (n + 1) + '"' + (n === 5 ? " selected" : "") + ">" + n + "</option>"; }).join("") + "</select></label>" +
      '<label class="field"><span class="lbl">Map size</span><select id="sSize"><option value="small">Small (58×35)</option><option value="standard" selected>Standard (74×45)</option><option value="large">Large (92×56)</option></select></label>' +
      '<label class="field"><span class="lbl">Difficulty</span><select id="sDiff"><option value="settler">Settler</option><option value="chieftain" selected>Chieftain</option><option value="warlord">Warlord</option><option value="emperor">Emperor</option></select></label>' +
      '<label class="field"><span class="lbl">Map seed</span><input id="sSeed" type="number" min="1" placeholder="random" style="width:110px"></label>' +
      "</div>" +
      '<div class="m-foot">' + (hasSave && first ? '<button class="btn" id="sCont">Continue Saved Game</button>' : "") + (!first ? '<button class="btn" id="sBack">Cancel</button>' : "") + '<button class="btn primary" id="sGo">Start Game</button></div></div>';
    var card = this.modal(html, "start");
    card.querySelectorAll(".fac").forEach(function (b) {
      b.onclick = function () { card.querySelectorAll(".fac").forEach(function (x) { x.classList.remove("on"); }); b.classList.add("on"); chosen = b.getAttribute("data-f"); };
    });
    var cont = card.querySelector("#sCont"); if (cont) cont.onclick = function () { self.closeModal(); self.loadSave(); };
    var back = card.querySelector("#sBack"); if (back) back.onclick = function () { self.closeModal(); };
    card.querySelector("#sGo").onclick = function () {
      self.lastFaction = chosen;
      var seed = +card.querySelector("#sSeed").value || 0;
      var g = new FA.Game().newGame({ faction: chosen, numCivs: +card.querySelector("#sCivs").value, size: card.querySelector("#sSize").value, difficulty: card.querySelector("#sDiff").value, seed: seed });
      self.bindGame(g);
      self.startTurnUI(true);
    };
  };

  UI.prototype.showGameOver = function () {
    var g = this.g, s = g.s, me = this.st.viewer, self = this;
    if (this.modalOpen() && $("modalCard").querySelector("#goNew")) return;
    var won = s.winner === me;
    var how = { science: "completed the Orbital Launch", domination: "conquered the continent", score: "had the highest score when the turn limit was reached", defeat: "outlasted you" }[s.winType] || "won";
    var who = s.winner >= 0 ? s.players[s.winner].name : "No one";
    var ranks = s.players.slice().sort(function (a, b) { return g.score(b.id) - g.score(a.id); }).map(function (p) {
      return '<div class="nation"><span class="swatch" style="background:' + p.color + '"></span><div><div class="nm">' + esc(p.name) + (p.id === me ? " (you)" : "") + '</div></div><span class="num">' + g.score(p.id) + "</span></div>";
    }).join("");
    var card = this.modal('<div class="m-pad"><h2>' + (won ? "Victory" : "Defeat") + "</h2><p>" + esc(who) + " " + esc(how) + " in " + esc(g.yearStr()) + ", turn " + s.turn + ".</p><div>" + ranks + "</div>" +
      '<div class="m-foot"><button class="btn" id="goLook">Look at the Map</button><button class="btn primary" id="goNew">New Game</button></div></div>', "diplo");
    card.querySelector("#goLook").onclick = function () { self.st.reveal = true; self.closeModal(); self.dirty = true; };
    card.querySelector("#goNew").onclick = function () { self.st.reveal = false; self.showStart(); };
  };

  // ---------- turn flow ----------
  UI.prototype.save = function () {
    if (!this.g) return false;
    return storeSet(SAVE_KEY, this.g.serialize());
  };
  UI.prototype.loadSave = function () {
    var raw = storeGet(SAVE_KEY);
    if (!raw) { this.feed("No saved game found.", "warn"); return false; }
    try {
      var g = new FA.Game().load(raw);
      this.bindGame(g); this.startTurnUI(false);
      this.feed("Saved game loaded: turn " + g.s.turn + ".", "info");
      return true;
    } catch (e) { this.feed("The save could not be read.", "bad"); return false; }
  };

  UI.prototype.startTurnUI = function (fresh) {
    var g = this.g, me = this.st.viewer;
    this.r.resize();
    var first = g.playerUnits(me)[0], cap = g.playerCities(me).filter(function (c) { return c.capital; })[0];
    if (fresh || !this.centered) { this.r.cam.z = 1.25; this.r.centerOn(cap ? cap.idx : first ? first.idx : 0); this.centered = true; }
    this.save();
    this.refresh();
    var self = this;
    var props = g.s.proposals.filter(function (p) { return g.s.war[me][p.from]; });
    g.s.proposals = [];
    var chain = function () {
      if (props.length) { self.showProposal(props.shift(), chain); return; }
      if (!g.s.players[me].researching && g.availableTechs(me).length && g.playerCities(me).length) { self.showTech(); return; }
      self.nextUnit();
    };
    chain();
    // Cities that finished their build and sit idle.
    g.playerCities(me).forEach(function (c) { if (!c.build) self.feed(c.name + " needs something to produce.", "warn"); });
  };

  UI.prototype.endTurn = function (force) {
    var g = this.g, self = this;
    if (!g || g.s.winner !== null || this.busy) return;
    if (!force && g.idleUnits(this.st.viewer).length) { this.nextUnit(); return; }
    this.busy = true;
    $("busy").hidden = false; $("endTurn").disabled = true;
    this.select(null);
    setTimeout(function () {
      try { g.endTurn(); } catch (e) { console.error(e); self.feed("Something went wrong during the AI turn: " + e.message, "bad"); }
      self.busy = false; $("busy").hidden = true; $("endTurn").disabled = false;
      if (g.s.winner !== null) { self.refresh(); self.showGameOver(); return; }
      self.startTurnUI(false);
    }, 30);
  };

  return UI;
})();
