// Frontier: America — canvas map renderer.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.Renderer = (function () {
  var T = FA.TERRAIN, U = FA.UNITS, RES = FA.RESOURCES, SQ = FA.Hex.SQRT3, EDGE = FA.Hex.EDGE;
  var S = 26; // world hex size (centre to corner)

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r * k))); g = Math.max(0, Math.min(255, Math.round(g * k))); b = Math.max(0, Math.min(255, Math.round(b * k)));
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function Renderer(canvas, mini) {
    this.cv = canvas; this.ctx = canvas.getContext("2d");
    this.mini = mini; this.mctx = mini ? mini.getContext("2d") : null;
    this.cam = { x: 0, y: 0, z: 1 };
    this.floaters = [];
    this.dpr = 1;
  }
  Renderer.prototype.S = S;

  Renderer.prototype.attach = function (game) {
    this.g = game;
    var s = game.s, self = this;
    this.colors = s.tiles.map(function (t) { return shade(T[t.t].color, 0.9 + t.v * 0.2); });
    this.worldW = S * SQ * (s.W + 0.5) + S;
    this.worldH = S * 1.5 * s.H + S;
    void self;
  };

  Renderer.prototype.resize = function () {
    var dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    this.dpr = dpr;
    var w = this.cv.clientWidth, h = this.cv.clientHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.vw = w; this.vh = h;
  };

  Renderer.prototype.toWorld = function (sx, sy) { return [sx / this.cam.z + this.cam.x, sy / this.cam.z + this.cam.y]; };
  Renderer.prototype.tileAtScreen = function (sx, sy) { var w = this.toWorld(sx, sy); return this.g.grid.pixelToTile(w[0], w[1], S); };
  Renderer.prototype.centerOn = function (idx) {
    var c = this.g.grid.center(idx, S);
    this.cam.x = c[0] - this.vw / 2 / this.cam.z; this.cam.y = c[1] - this.vh / 2 / this.cam.z;
    this.clamp();
  };
  Renderer.prototype.clamp = function () {
    var z = this.cam.z, mx = this.worldW - this.vw / z, my = this.worldH - this.vh / z;
    this.cam.x = mx < 0 ? mx / 2 : Math.max(-S, Math.min(mx + S, this.cam.x));
    this.cam.y = my < 0 ? my / 2 : Math.max(-S, Math.min(my + S, this.cam.y));
  };
  Renderer.prototype.zoomAt = function (f, sx, sy) {
    var before = this.toWorld(sx, sy);
    var minZ = Math.min(this.vw / this.worldW, this.vh / this.worldH) * 0.95;
    this.cam.z = Math.max(Math.max(0.25, minZ), Math.min(2.6, this.cam.z * f));
    this.cam.x = before[0] - sx / this.cam.z; this.cam.y = before[1] - sy / this.cam.z;
    this.clamp();
  };

  Renderer.prototype.floatText = function (idx, text, color) {
    this.floaters.push({ idx: idx, text: text, color: color, t0: Date.now() });
  };

  function hexPath(ctx, x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i - 30);
      var px = x + r * Math.cos(a), py = y + r * Math.sin(a);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function corner(x, y, r, i) { var a = Math.PI / 180 * (60 * i - 30); return [x + r * Math.cos(a), y + r * Math.sin(a)]; }

  Renderer.prototype.decorate = function (ctx, t, x, y, r) {
    var v = t.v;
    switch (t.t) {
      case "forest":
        ctx.fillStyle = "rgba(20,55,25,0.85)";
        [[-0.35, 0.1], [0.3, 0.15], [-0.02, -0.3], [0.05, 0.42]].forEach(function (o, k) {
          if (k === 3 && v < 0.5) return;
          var tx = x + o[0] * r, ty = y + o[1] * r, h = r * 0.42;
          ctx.beginPath(); ctx.moveTo(tx, ty - h); ctx.lineTo(tx + h * 0.45, ty + h * 0.35); ctx.lineTo(tx - h * 0.45, ty + h * 0.35); ctx.fill();
        });
        break;
      case "hills":
        ctx.strokeStyle = "rgba(70,55,30,0.7)"; ctx.lineWidth = Math.max(1, r * 0.08);
        [[-0.3, 0.15], [0.28, -0.1]].forEach(function (o) {
          ctx.beginPath(); ctx.arc(x + o[0] * r, y + o[1] * r + r * 0.2, r * 0.32, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        });
        break;
      case "mountains":
        var snow = t.lat > 37 || v > 0.7;
        [[-0.25, 0.25, 0.62], [0.25, 0.3, 0.5]].forEach(function (o) {
          var bx = x + o[0] * r, by = y + o[1] * r, h = r * o[2];
          ctx.fillStyle = "#5b544d";
          ctx.beginPath(); ctx.moveTo(bx, by - h); ctx.lineTo(bx + h * 0.75, by + h * 0.25); ctx.lineTo(bx - h * 0.75, by + h * 0.25); ctx.fill();
          ctx.fillStyle = "#3f3a35";
          ctx.beginPath(); ctx.moveTo(bx, by - h); ctx.lineTo(bx + h * 0.75, by + h * 0.25); ctx.lineTo(bx + h * 0.1, by + h * 0.25); ctx.fill();
          if (snow) { ctx.fillStyle = "#f1f1ee"; ctx.beginPath(); ctx.moveTo(bx, by - h); ctx.lineTo(bx + h * 0.25, by - h * 0.62); ctx.lineTo(bx - h * 0.25, by - h * 0.62); ctx.fill(); }
        });
        break;
      case "desert":
        ctx.fillStyle = "rgba(150,110,50,0.45)";
        for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + Math.cos(v * 40 + k * 2.1) * r * 0.45, y + Math.sin(v * 31 + k * 1.7) * r * 0.4, r * 0.06, 0, 7); ctx.fill(); }
        if (v > 0.6) { ctx.strokeStyle = "rgba(60,110,50,0.8)"; ctx.lineWidth = Math.max(1, r * 0.08); ctx.beginPath(); ctx.moveTo(x + r * 0.2, y + r * 0.3); ctx.lineTo(x + r * 0.2, y - r * 0.15); ctx.moveTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.05, y - r * 0.08); ctx.stroke(); }
        break;
      case "marsh":
        ctx.strokeStyle = "rgba(40,90,120,0.7)"; ctx.lineWidth = Math.max(1, r * 0.07);
        for (var m = -1; m <= 1; m++) { ctx.beginPath(); ctx.moveTo(x - r * 0.35, y + m * r * 0.25); ctx.lineTo(x + r * 0.35, y + m * r * 0.25); ctx.stroke(); }
        break;
      case "plains":
        ctx.strokeStyle = "rgba(120,110,40,0.55)"; ctx.lineWidth = Math.max(1, r * 0.06);
        for (var p = 0; p < 3; p++) { var px = x + (p - 1) * r * 0.35, py = y + Math.sin(v * 10 + p) * r * 0.25; ctx.beginPath(); ctx.moveTo(px - r * 0.08, py + r * 0.1); ctx.lineTo(px, py - r * 0.1); ctx.lineTo(px + r * 0.08, py + r * 0.1); ctx.stroke(); }
        break;
      case "coast": case "ocean": case "lake":
        if (v > 0.55) { ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = Math.max(1, r * 0.06); ctx.beginPath(); ctx.arc(x - r * 0.1, y, r * 0.22, Math.PI * 1.15, Math.PI * 1.85); ctx.arc(x + r * 0.32, y, r * 0.22, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
        break;
    }
  };

  Renderer.prototype.drawImprovement = function (ctx, imp, x, y, r) {
    ctx.save();
    if (imp === "farm") {
      ctx.strokeStyle = "rgba(240,215,110,0.9)"; ctx.lineWidth = Math.max(1, r * 0.07);
      for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x - r * 0.45, y + r * 0.45 + i * r * 0.12); ctx.lineTo(x + r * 0.1, y + r * 0.45 + i * r * 0.12 - r * 0.15); ctx.stroke(); }
    } else if (imp === "mine") {
      ctx.fillStyle = "#2b2520"; ctx.beginPath(); ctx.arc(x - r * 0.35, y + r * 0.42, r * 0.16, Math.PI, 0); ctx.fill();
    } else if (imp === "mill") {
      ctx.fillStyle = "#7a5230"; ctx.fillRect(x - r * 0.5, y + r * 0.3, r * 0.3, r * 0.2);
    } else if (imp === "ranch") {
      ctx.strokeStyle = "#e6d6b0"; ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.strokeRect(x - r * 0.55, y + r * 0.25, r * 0.4, r * 0.25);
    }
    ctx.restore();
  };

  Renderer.prototype.draw = function (ui) {
    var g = this.g; if (!g) return;
    var s = g.s, ctx = this.ctx, grid = g.grid, cam = this.cam, z = cam.z, dpr = this.dpr;
    var me = ui.viewer, pl = s.players[me], ex = pl.explored, vis = pl.visible || ex, reveal = ui.reveal;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0a1220"; ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -cam.x * z * dpr, -cam.y * z * dpr);
    var r0 = Math.max(0, Math.floor((cam.y - S) / (1.5 * S))), r1 = Math.min(s.H - 1, Math.ceil((cam.y + this.vh / z) / (1.5 * S)));
    var c0 = Math.max(0, Math.floor((cam.x - S * 2) / (S * SQ))), c1 = Math.min(s.W - 1, Math.ceil((cam.x + this.vw / z) / (S * SQ)));
    var detail = S * z > 13, R = S + 0.6 / z;
    var shown = [];
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
      var i = r * s.W + c;
      if (!ex[i] && !reveal) continue;
      shown.push(i);
      var p = grid.center(i, S), t = s.tiles[i];
      hexPath(ctx, p[0], p[1], R);
      ctx.fillStyle = this.colors[i]; ctx.fill();
      if (detail) this.decorate(ctx, t, p[0], p[1], S);
    }
    // Rivers.
    ctx.strokeStyle = "#4da3dc"; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2.2, S * 0.17);
    ctx.beginPath();
    (s.riverPaths || []).forEach(function (path) {
      // Smooth curve through tile centres (quadratic through midpoints), split at unexplored tiles.
      var run = [];
      var flush = function () {
        if (run.length >= 2) {
          ctx.moveTo(run[0][0], run[0][1]);
          for (var q = 1; q < run.length - 1; q++) {
            var mx = (run[q][0] + run[q + 1][0]) / 2, my = (run[q][1] + run[q + 1][1]) / 2;
            ctx.quadraticCurveTo(run[q][0], run[q][1], mx, my);
          }
          ctx.lineTo(run[run.length - 1][0], run[run.length - 1][1]);
        }
        run = [];
      };
      for (var k = 0; k < path.length; k++) {
        if (!reveal && !ex[path[k]]) { flush(); continue; }
        run.push(grid.center(path[k], S));
      }
      flush();
    });
    ctx.stroke();

    // Improvements and resources.
    if (detail) for (var q = 0; q < shown.length; q++) {
      var ti = shown[q], tt = s.tiles[ti], cp = grid.center(ti, S);
      if (tt.imp) this.drawImprovement(ctx, tt.imp, cp[0], cp[1], S);
      if (tt.res && tt.city < 0) {
        var rd = RES[tt.res], known = g.hasTech(me, rd.tech);
        if (known || reveal) {
          var rx = cp[0] + S * 0.42, ry = cp[1] + S * 0.4;
          ctx.fillStyle = "rgba(10,15,25,0.75)"; ctx.beginPath(); ctx.arc(rx, ry, S * 0.24, 0, 7); ctx.fill();
          ctx.fillStyle = rd.color; ctx.beginPath(); ctx.arc(rx, ry, S * 0.17, 0, 7); ctx.fill();
          ctx.fillStyle = rd.color === "#111111" || rd.color === "#333333" ? "#fff" : "#1a1a1a";
          ctx.font = "700 " + (S * 0.22) + "px 'IBM Plex Sans Condensed', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(rd.glyph, rx, ry + 0.5);
        }
      }
    }

    // Territory tint and borders.
    for (var w = 0; w < shown.length; w++) {
      var ii = shown[w], ow = s.tiles[ii].owner;
      if (ow < 0) continue;
      var pc = grid.center(ii, S), col = s.players[ow].color;
      hexPath(ctx, pc[0], pc[1], S);
      ctx.fillStyle = rgba(col, 0.16); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, S * 0.12);
      for (var d = 0; d < 6; d++) {
        var n = grid.nbDir(ii, d);
        if (n >= 0 && s.tiles[n].owner === ow) continue;
        var e = EDGE[d], A = corner(pc[0], pc[1], S * 0.93, e[0]), Bc = corner(pc[0], pc[1], S * 0.93, e[1]);
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Bc[0], Bc[1]); ctx.stroke();
      }
    }

    // Fog over explored but not visible tiles.
    if (!reveal) {
      ctx.fillStyle = "rgba(8,12,22,0.48)";
      for (var f = 0; f < shown.length; f++) {
        var fi = shown[f];
        if (vis[fi]) continue;
        var fp = grid.center(fi, S); hexPath(ctx, fp[0], fp[1], R); ctx.fill();
      }
    }

    // Selection overlays.
    if (ui.reach) {
      ctx.fillStyle = "rgba(255,248,220,0.18)";
      for (var key in ui.reach) { var rp = grid.center(+key, S); hexPath(ctx, rp[0], rp[1], S * 0.9); ctx.fill(); }
    }
    if (ui.targets) {
      ctx.strokeStyle = "#ff5a4f"; ctx.lineWidth = 3;
      ui.targets.forEach(function (ti2) { var tp = grid.center(ti2, S); hexPath(ctx, tp[0], tp[1], S * 0.82); ctx.stroke(); });
    }
    if (ui.path && ui.path.length) {
      ctx.strokeStyle = "rgba(255,240,180,0.9)"; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
      ctx.beginPath();
      var sp = grid.center(ui.pathFrom, S); ctx.moveTo(sp[0], sp[1]);
      ui.path.forEach(function (pi) { var pp = grid.center(pi, S); ctx.lineTo(pp[0], pp[1]); });
      ctx.stroke(); ctx.setLineDash([]);
      var last = grid.center(ui.path[ui.path.length - 1], S);
      ctx.fillStyle = ui.pathAttack ? "#ff5a4f" : "#fff0b4";
      ctx.beginPath(); ctx.arc(last[0], last[1], 5, 0, 7); ctx.fill();
      if (ui.pathTurns > 1) {
        ctx.fillStyle = "#0a1220"; ctx.font = "700 12px 'IBM Plex Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(ui.pathTurns, last[0], last[1] - 14);
        ctx.fillStyle = "#fff0b4"; ctx.fillText(ui.pathTurns, last[0] - 1, last[1] - 15);
      }
    }

    // Cities.
    for (var cid in s.cities) {
      var cty = s.cities[cid];
      if (!ex[cty.idx] && !reveal) continue;
      this.drawCity(ctx, cty, grid.center(cty.idx, S), me, z);
    }

    // Units.
    for (var u2 = 0; u2 < shown.length; u2++) {
      var ui2 = shown[u2];
      if (!vis[ui2] && !reveal) continue;
      var us = g.unitsAt(ui2);
      if (!us.length) continue;
      var up = grid.center(ui2, S), mil = null, civ = null;
      us.forEach(function (x) { if (g.isMil(x)) mil = x; else civ = x; });
      if (civ) this.drawUnit(ctx, civ, up[0] - (mil ? S * 0.35 : 0), up[1] + (mil ? S * 0.28 : 0), mil ? 0.72 : 1, ui.sel === civ.id);
      if (mil) this.drawUnit(ctx, mil, up[0] + (civ ? S * 0.12 : 0), up[1] - (civ ? S * 0.08 : 0), 1, ui.sel === mil.id);
    }

    if (ui.hover >= 0 && ui.hover !== undefined) {
      var hp = grid.center(ui.hover, S);
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.5; hexPath(ctx, hp[0], hp[1], S * 0.96); ctx.stroke();
    }

    // Floating combat text.
    var now = Date.now(), self = this;
    this.floaters = this.floaters.filter(function (fl) { return now - fl.t0 < 1400; });
    this.floaters.forEach(function (fl) {
      var age = (now - fl.t0) / 1400, fp2 = grid.center(fl.idx, S);
      ctx.globalAlpha = 1 - age;
      ctx.font = "700 15px 'IBM Plex Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#000"; ctx.fillText(fl.text, fp2[0] + 1, fp2[1] - S * 0.6 - age * 22 + 1);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fp2[0], fp2[1] - S * 0.6 - age * 22);
      ctx.globalAlpha = 1;
    });
    void self;
    return this.floaters.length > 0;
  };

  Renderer.prototype.drawUnit = function (ctx, u, x, y, k, selected) {
    var g = this.g, pl = g.s.players[u.owner], d = U[u.type], r = S * 0.42 * k;
    if (selected) {
      ctx.strokeStyle = "#ffe27a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.9, r * 0.3, 0, 0, 7); ctx.fill();
    if (d.cls === "civilian") {
      ctx.fillStyle = pl.color; ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = pl.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = "#0c1018"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#0c1018"; ctx.font = "700 " + Math.round(r * 0.95) + "px 'IBM Plex Sans Condensed', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(d.abbr, x, y + 0.5);
    if (u.hp < 100) {
      ctx.fillStyle = "#200"; ctx.fillRect(x - r, y + r + 2, r * 2, 4);
      ctx.fillStyle = u.hp > 60 ? "#5fd35f" : u.hp > 30 ? "#f0c330" : "#ef4b3f"; ctx.fillRect(x - r, y + r + 2, r * 2 * u.hp / 100, 4);
    }
    if (u.fort || u.work) {
      ctx.fillStyle = u.work ? "#f0d36b" : "#cfd8e3";
      ctx.beginPath(); ctx.arc(x + r * 0.85, y - r * 0.85, r * 0.32, 0, 7); ctx.fill();
      ctx.fillStyle = "#0c1018"; ctx.font = "700 " + Math.round(r * 0.4) + "px sans-serif";
      ctx.fillText(u.work ? "W" : "F", x + r * 0.85, y - r * 0.83);
    }
    if (u.owner === this.g.s.players.findIndex(function (p) { return p.human; }) && u.mp > 0 && !u.fort && !u.sleep && !u.work) {
      ctx.fillStyle = "#ffe27a"; ctx.beginPath(); ctx.arc(x - r * 0.85, y - r * 0.85, 3, 0, 7); ctx.fill();
    }
  };

  Renderer.prototype.drawCity = function (ctx, c, p, me, z) {
    var g = this.g, pl = g.s.players[c.owner], x = p[0], y = p[1];
    // Buildings cluster.
    ctx.fillStyle = "#e9e2d0"; ctx.strokeStyle = "#2a2420"; ctx.lineWidth = 1;
    [[-0.4, 0.05, 0.3, 0.3], [0.05, -0.15, 0.34, 0.42], [-0.05, 0.25, 0.42, 0.24], [0.4, 0.15, 0.22, 0.3]].forEach(function (b) {
      ctx.fillRect(x + b[0] * S - b[2] * S / 2, y + b[1] * S - b[3] * S / 2, b[2] * S, b[3] * S);
      ctx.strokeRect(x + b[0] * S - b[2] * S / 2, y + b[1] * S - b[3] * S / 2, b[2] * S, b[3] * S);
    });
    ctx.fillStyle = pl.color; ctx.fillRect(x + 0.05 * S - 2, y - 0.6 * S, 2.5, S * 0.3);
    ctx.beginPath(); ctx.moveTo(x + 0.05 * S, y - 0.6 * S); ctx.lineTo(x + 0.28 * S, y - 0.52 * S); ctx.lineTo(x + 0.05 * S, y - 0.44 * S); ctx.fill();
    // Banner.
    var fs = Math.max(10, Math.min(15, 12 / Math.sqrt(z)));
    ctx.font = "600 " + fs + "px 'IBM Plex Sans Condensed', sans-serif";
    var label = (c.capital ? "★ " : "") + c.name, tw = ctx.measureText(label).width, bw = tw + fs * 2.6, bh = fs * 1.6;
    var bx = x - bw / 2, by = y - S * 1.05 - bh;
    ctx.fillStyle = "rgba(10,16,28,0.9)"; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = pl.color; ctx.fillRect(bx, by, fs * 1.7, bh);
    ctx.fillStyle = "#0c1018"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 " + fs + "px 'IBM Plex Mono', monospace"; ctx.fillText(c.pop, bx + fs * 0.85, by + bh / 2 + 0.5);
    ctx.fillStyle = "#f3ecd9"; ctx.font = "600 " + fs + "px 'IBM Plex Sans Condensed', sans-serif"; ctx.textAlign = "left";
    ctx.fillText(label, bx + fs * 2.1, by + bh / 2 + 0.5);
    var maxHp = g.cityMaxHp(c);
    if (c.hp < maxHp) {
      ctx.fillStyle = "#300"; ctx.fillRect(bx, by + bh, bw, 3);
      ctx.fillStyle = "#ef4b3f"; ctx.fillRect(bx, by + bh, bw * c.hp / maxHp, 3);
    }
    if (c.owner === me && c.build) {
      var cost = g.itemCost(c.build);
      if (isFinite(cost)) { ctx.fillStyle = "#e3b341"; ctx.fillRect(bx + fs * 1.7, by + bh - 2, (bw - fs * 1.7) * Math.min(1, c.prod / cost), 2); }
    }
  };

  // Minimap: one pixel block per tile.
  Renderer.prototype.drawMini = function (me, reveal) {
    if (!this.mctx) return;
    var g = this.g, s = g.s, m = this.mctx, ex = s.players[me].explored;
    var W = this.mini.width, H = this.mini.height, cw = W / (s.W + 0.5), ch = H / s.H;
    m.fillStyle = "#0a1220"; m.fillRect(0, 0, W, H);
    for (var i = 0; i < s.tiles.length; i++) {
      if (!ex[i] && !reveal) continue;
      var t = s.tiles[i], r = (i / s.W) | 0, c = i % s.W;
      m.fillStyle = t.owner >= 0 ? s.players[t.owner].color : T[t.t].color;
      if (t.city >= 0) m.fillStyle = "#ffffff";
      m.fillRect((c + 0.5 * (r & 1)) * cw, r * ch, Math.ceil(cw), Math.ceil(ch));
    }
    var sx = W / this.worldW, sy = H / this.worldH;
    m.strokeStyle = "#ffe27a"; m.lineWidth = 1.5;
    m.strokeRect(this.cam.x * sx, this.cam.y * sy, this.vw / this.cam.z * sx, this.vh / this.cam.z * sy);
  };

  return Renderer;
})();
