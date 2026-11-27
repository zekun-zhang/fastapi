// Hex map renderer (Canvas 2D). World units are kilometres, y pointing south.
(function (CIV) {
  var SQ3 = Math.sqrt(3);
  var TERRAIN_COLORS = { ocean: "#1c4f78", coast: "#2f7eae", lake: "#3f95c4", grassland: "#6e9f45", plains: "#b8a95a", desert: "#dcc48a",
    hills: "#8f8a56", mountains: "#857c72", tundra: "#a6a68c" };
  var DISTRICT_COLORS = {
    "Campus": "#4aa3ff", "Industrial Zone": "#e8822a", "Commercial Hub": "#f2c230", "Harbor": "#27b3ad", "Theater Square": "#a66bd6",
    "Entertainment Complex": "#6cc24a", "Aerodrome": "#a9b6c4", "Holy Site": "#f2efe6", "Medical Center": "#e05a5a", "Farmlands": "#b6cf52",
    "Mine": "#a3713f", "Logistics Hub": "#c9a27a", "Encampment": "#b8463c", "Government Plaza": "#dcbf74", "Power Plant": "#f0df4a", "Neighborhood": "#8a8f99",
  };
  var DISTRICT_ABBR = { "Campus": "Ca", "Industrial Zone": "In", "Commercial Hub": "Co", "Harbor": "Ha", "Theater Square": "Th",
    "Entertainment Complex": "En", "Aerodrome": "Ae", "Holy Site": "Ho", "Medical Center": "Me", "Farmlands": "Fa", "Mine": "Mi",
    "Logistics Hub": "Lo", "Encampment": "Ec", "Government Plaza": "Go", "Power Plant": "Pw", "Neighborhood": "Ne" };
  var RES_STYLE = { oil: ["#111", "#f2c230", "Oil"], coal: ["#3a3a3a", "#ddd", "Coal"], gold: ["#f2c230", "#3a2a00", "Ore"], timber: ["#6b4a2b", "#f3e2c8", "Timber"],
    fish: ["#5fc0ef", "#08324a", "Fish"], cattle: ["#b97a4a", "#fff", "Cattle"], wheat: ["#e9c85a", "#4a3a00", "Wheat"], fruit: ["#e0503a", "#fff", "Fruit"],
    wine: ["#7a2346", "#fde", "Wine"], poultry: ["#f1e3c2", "#5a3a10", "Poultry"] };
  CIV.DISTRICT_COLORS = DISTRICT_COLORS;
  CIV.RES_STYLE = RES_STYLE;

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return "rgb(" + Math.min(255, Math.round(r * k)) + "," + Math.min(255, Math.round(g * k)) + "," + Math.min(255, Math.round(b * k)) + ")";
  }
  function hash(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function World(d) {
    var m = d.meta, H = d.hexes;
    this.d = d; this.m = m; this.H = H;
    this.n = H.i.length;
    this.R = m.R / 1000; this.dx = m.dx / 1000; this.dy = m.dy / 1000;
    this.x0 = m.x0 / 1000; this.y1 = m.y1 / 1000;
    this.cols = m.cols; this.rows = m.rows;
    this.local = new Int32Array(m.cols * m.rows).fill(-1);
    this.cx = new Float32Array(this.n); this.cy = new Float32Array(this.n);
    this.col = new Int32Array(this.n); this.row = new Int32Array(this.n);
    for (var k = 0; k < this.n; k++) {
      var gi = H.i[k], c = gi % m.cols, r = (gi / m.cols) | 0;
      this.local[gi] = k; this.col[k] = c; this.row[k] = r;
      this.cx[k] = this.dx * (c + 0.5 * (r & 1)) + this.dx / 2;
      this.cy[k] = this.dy * r + this.R;
    }
    this.W = this.dx * (m.cols + 1); this.Hh = this.dy * m.rows + 2 * this.R;
    this.terrain = H.t.map(function (t) { return m.tcode[t]; });
    var self = this;
    this.baseColor = H.t.map(function (t, k) {
      var tn = m.tcode[t], f = m.fcode[H.f[k]], c = TERRAIN_COLORS[tn];
      if (f === "forest") c = tn === "hills" ? "#56703a" : "#4d7a35";
      if (f === "marsh") c = "#5c8a6a";
      return shade(c, 0.92 + hash(k) * 0.16);
    });
    void self;
  }
  World.prototype.nb = function (k) {
    var c = this.col[k], r = this.row[k], out = [];
    var d = (r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
    for (var j = 0; j < 6; j++) {
      var cc = c + d[j][0], rr = r + d[j][1];
      out.push(cc < 0 || rr < 0 || cc >= this.cols || rr >= this.rows ? -1 : this.local[rr * this.cols + cc]);
    }
    return out;
  };
  World.prototype.fx = function (xkm) { return xkm - this.x0; };
  World.prototype.fy = function (ykm) { return this.y1 - ykm; };
  World.prototype.pick = function (wx, wy) {
    // Axial rounding for pointy-top odd-r offset grid.
    var x = wx - this.dx / 2, y = wy - this.R, s = this.R;
    var q = (SQ3 / 3 * x - y / 3) / s, r = (2 / 3 * y) / s, cx = q, cz = r, cy = -cx - cz;
    var rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
    var ddx = Math.abs(rx - cx), ddy = Math.abs(ry - cy), ddz = Math.abs(rz - cz);
    if (ddx > ddy && ddx > ddz) rx = -ry - rz; else if (ddy > ddz) ry = -rx - rz; else rz = -rx - ry;
    var row = rz, col = rx + (rz - (rz & 1)) / 2;
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return -1;
    return this.local[row * this.cols + col];
  };
  World.prototype.isLand = function (k) { var t = this.terrain[k]; return t !== "ocean" && t !== "coast" && t !== "lake"; };

  function Renderer(canvas, world) {
    this.cv = canvas; this.ctx = canvas.getContext("2d"); this.w = world;
    this.cam = { x: 0, y: 0, z: 0.2 };
    this.dpr = 1;
  }
  Renderer.prototype.resize = function () {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = this.cv.clientWidth; this.vh = this.cv.clientHeight;
    this.cv.width = Math.round(this.vw * this.dpr); this.cv.height = Math.round(this.vh * this.dpr);
  };
  Renderer.prototype.fit = function (pad) {
    var w = this.w, padL = pad ? pad.l : 0, padT = pad ? pad.t : 0;
    var aw = this.vw - padL, ah = this.vh - padT;
    this.cam.z = Math.min(aw / w.W, ah / w.Hh) * 0.98;
    this.cam.x = w.W / 2 - (padL + aw / 2) / this.cam.z;
    this.cam.y = w.Hh / 2 - (padT + ah / 2) / this.cam.z;
  };
  Renderer.prototype.minZ = function () { return Math.min(this.vw / this.w.W, this.vh / this.w.Hh) * 0.6; };
  Renderer.prototype.zoomAt = function (f, sx, sy) {
    var wx = sx / this.cam.z + this.cam.x, wy = sy / this.cam.z + this.cam.y;
    this.cam.z = Math.max(this.minZ(), Math.min(14, this.cam.z * f));
    this.cam.x = wx - sx / this.cam.z; this.cam.y = wy - sy / this.cam.z;
  };
  Renderer.prototype.toWorld = function (sx, sy) { return [sx / this.cam.z + this.cam.x, sy / this.cam.z + this.cam.y]; };
  Renderer.prototype.toScreen = function (wx, wy) { return [(wx - this.cam.x) * this.cam.z, (wy - this.cam.y) * this.cam.z]; };
  Renderer.prototype.centerOn = function (wx, wy, z) {
    if (z) this.cam.z = z;
    this.cam.x = wx - this.vw / 2 / this.cam.z; this.cam.y = wy - this.vh / 2 / this.cam.z;
  };

  function hexPath(ctx, x, y, r) {
    ctx.moveTo(x + r * 0.8660254, y - r * 0.5);
    ctx.lineTo(x + r * 0.8660254, y + r * 0.5);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.8660254, y + r * 0.5);
    ctx.lineTo(x - r * 0.8660254, y - r * 0.5);
    ctx.lineTo(x, y - r);
    ctx.closePath();
  }
  var EDGE = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];
  function corner(x, y, r, i) { var a = Math.PI / 180 * (60 * i - 30); return [x + r * Math.cos(a), y + r * Math.sin(a)]; }

  Renderer.prototype.decorate = function (ctx, k, x, y, r) {
    var w = this.w, t = w.terrain[k], f = w.m.fcode[w.H.f[k]], v = hash(k);
    if (f === "forest") {
      ctx.fillStyle = "rgba(18,52,22,0.9)";
      var trees = [[-0.38, 0.12], [0.32, 0.18], [-0.02, -0.32], [0.04, 0.45], [0.42, -0.25]];
      for (var j = 0; j < (v > 0.5 ? 5 : 4); j++) {
        var tx = x + trees[j][0] * r, ty = y + trees[j][1] * r, h = r * 0.4;
        ctx.beginPath(); ctx.moveTo(tx, ty - h); ctx.lineTo(tx + h * 0.42, ty + h * 0.35); ctx.lineTo(tx - h * 0.42, ty + h * 0.35); ctx.fill();
      }
    } else if (f === "marsh") {
      ctx.strokeStyle = "rgba(30,80,110,0.75)"; ctx.lineWidth = Math.max(1, r * 0.07);
      for (var m = -1; m <= 1; m++) { ctx.beginPath(); ctx.moveTo(x - r * 0.4, y + m * r * 0.26); ctx.lineTo(x + r * 0.4, y + m * r * 0.26); ctx.stroke(); }
    }
    if (t === "mountains") {
      var snow = f === "snow" || w.H.e[k] > 2800;
      [[-0.28, 0.22, 0.66], [0.26, 0.3, 0.52]].forEach(function (o) {
        var bx = x + o[0] * r, by = y + o[1] * r, hh = r * o[2];
        ctx.fillStyle = "#5e564e"; ctx.beginPath(); ctx.moveTo(bx, by - hh); ctx.lineTo(bx + hh * 0.78, by + hh * 0.3); ctx.lineTo(bx - hh * 0.78, by + hh * 0.3); ctx.fill();
        ctx.fillStyle = "#433d37"; ctx.beginPath(); ctx.moveTo(bx, by - hh); ctx.lineTo(bx + hh * 0.78, by + hh * 0.3); ctx.lineTo(bx + hh * 0.08, by + hh * 0.3); ctx.fill();
        if (snow) { ctx.fillStyle = "#f4f4f0"; ctx.beginPath(); ctx.moveTo(bx, by - hh); ctx.lineTo(bx + hh * 0.27, by - hh * 0.6); ctx.lineTo(bx - hh * 0.27, by - hh * 0.6); ctx.fill(); }
      });
    } else if (t === "hills") {
      ctx.strokeStyle = "rgba(60,48,26,0.7)"; ctx.lineWidth = Math.max(1, r * 0.08);
      [[-0.3, 0.12], [0.28, -0.12]].forEach(function (o) { ctx.beginPath(); ctx.arc(x + o[0] * r, y + o[1] * r + r * 0.22, r * 0.32, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
    } else if (t === "desert") {
      ctx.strokeStyle = "rgba(160,120,60,0.55)"; ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, y + r * 0.1); ctx.quadraticCurveTo(x - r * 0.2, y - r * 0.15, x + r * 0.1, y + r * 0.1); ctx.quadraticCurveTo(x + r * 0.35, y + r * 0.3, x + r * 0.5, y + r * 0.05); ctx.stroke();
    } else if (t === "plains" && f !== "forest") {
      ctx.strokeStyle = "rgba(110,100,40,0.5)"; ctx.lineWidth = Math.max(1, r * 0.05);
      for (var p = 0; p < 3; p++) { var px = x + (p - 1) * r * 0.32, py = y + (hash(k + p) - 0.5) * r * 0.5; ctx.beginPath(); ctx.moveTo(px - r * 0.07, py + r * 0.1); ctx.lineTo(px, py - r * 0.1); ctx.lineTo(px + r * 0.07, py + r * 0.1); ctx.stroke(); }
    } else if (t === "coast" || t === "ocean" || t === "lake") {
      if (v > 0.6) { ctx.strokeStyle = "rgba(255,255,255,0.13)"; ctx.lineWidth = Math.max(1, r * 0.05); ctx.beginPath(); ctx.arc(x - r * 0.1, y, r * 0.2, Math.PI * 1.15, Math.PI * 1.85); ctx.arc(x + r * 0.3, y, r * 0.2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    }
  };

  // ui: { lens, lensColor(k)->css|null, hover, selCity, selCounty, districts, showYield }
  Renderer.prototype.draw = function (ui) {
    var ctx = this.ctx, w = this.w, cam = this.cam, z = cam.z, dpr = this.dpr, d = w.d;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0e2a44"; ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -cam.x * z * dpr, -cam.y * z * dpr);
    var x0 = cam.x - w.R * 2, x1 = cam.x + this.vw / z + w.R * 2, y0 = cam.y - w.R * 2, y1 = cam.y + this.vh / z + w.R * 2;
    var rpx = w.R * z, detail = rpx > 9, R = w.R + 0.7 / z;
    var vis = [];
    for (var k = 0; k < w.n; k++) {
      var cx = w.cx[k], cy = w.cy[k];
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
      vis.push(k);
    }
    // Base fill.
    var lensOn = ui.lensColor;
    for (var a = 0; a < vis.length; a++) {
      var h = vis[a], col = null;
      if (lensOn) col = lensOn(h);
      ctx.fillStyle = col || w.baseColor[h];
      ctx.beginPath(); hexPath(ctx, w.cx[h], w.cy[h], R); ctx.fill();
    }
    if (detail && ui.terrainDetail) for (var b = 0; b < vis.length; b++) this.decorate(ctx, vis[b], w.cx[vis[b]], w.cy[vis[b]], w.R);
    if (rpx > 6) {
      ctx.strokeStyle = "rgba(0,0,0,0.13)"; ctx.lineWidth = 1 / z;
      ctx.beginPath();
      for (var g = 0; g < vis.length; g++) hexPath(ctx, w.cx[vis[g]], w.cy[vis[g]], w.R);
      ctx.stroke();
    }
    // Rivers.
    if (ui.rivers) {
      ctx.strokeStyle = "#4aa6e0"; ctx.lineCap = "round"; ctx.lineJoin = "round";
      d.features.rivers.forEach(function (rv) {
        ctx.lineWidth = (rv.r <= 3 ? 2.8 : rv.r <= 5 ? 2.0 : 1.3) * Math.min(2.2, Math.max(0.55, rpx / 8)) / z;
        ctx.beginPath();
        rv.c.forEach(function (p, i) { var X = w.fx(p[0]), Y = w.fy(p[1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke();
      });
    }
    // Region borders (states or metros) along hex edges.
    var borderOf = ui.borderKey;
    if (borderOf) {
      ctx.strokeStyle = ui.borderColor || "rgba(255,255,255,0.75)"; ctx.lineWidth = Math.max(1.2 / z, (ui.borderWidth || 2) / z);
      ctx.beginPath();
      for (var e = 0; e < vis.length; e++) {
        var hk = vis[e], key = borderOf(hk);
        if (key === null || key === undefined) continue;
        var nbs = w.nb(hk);
        for (var j = 0; j < 6; j++) {
          var nk = nbs[j];
          if (nk >= 0 && borderOf(nk) === key) continue;
          if (nk < 0 || (!w.isLand(nk) && !ui.borderWater)) { /* coastline */ }
          var ed = EDGE[j], A = corner(w.cx[hk], w.cy[hk], w.R, ed[0]), Bc = corner(w.cx[hk], w.cy[hk], w.R, ed[1]);
          ctx.moveTo(A[0], A[1]); ctx.lineTo(Bc[0], Bc[1]);
        }
      }
      ctx.stroke();
    }
    // Selected metro outline.
    if (ui.selCity !== null && ui.selCity !== undefined) {
      var sc = ui.selCity, Hc = w.H.city;
      ctx.strokeStyle = "#ffe27a"; ctx.lineWidth = 3 / z; ctx.beginPath();
      for (var s2 = 0; s2 < vis.length; s2++) {
        var hk2 = vis[s2];
        if (Hc[hk2] !== sc) continue;
        var nb2 = w.nb(hk2);
        for (var j2 = 0; j2 < 6; j2++) {
          if (nb2[j2] >= 0 && Hc[nb2[j2]] === sc) continue;
          var ed2 = EDGE[j2], A2 = corner(w.cx[hk2], w.cy[hk2], w.R, ed2[0]), B2 = corner(w.cx[hk2], w.cy[hk2], w.R, ed2[1]);
          ctx.moveTo(A2[0], A2[1]); ctx.lineTo(B2[0], B2[1]);
        }
      }
      ctx.stroke();
    }
    if (ui.selCounty !== null && ui.selCounty !== undefined) {
      var cc2 = ui.selCounty, Hcc = w.H.c;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5 / z; ctx.setLineDash([6 / z, 4 / z]); ctx.beginPath();
      for (var s3 = 0; s3 < vis.length; s3++) {
        var hk3 = vis[s3];
        if (Hcc[hk3] !== cc2) continue;
        var nb3 = w.nb(hk3);
        for (var j3 = 0; j3 < 6; j3++) {
          if (nb3[j3] >= 0 && Hcc[nb3[j3]] === cc2) continue;
          var ed3 = EDGE[j3], A3 = corner(w.cx[hk3], w.cy[hk3], w.R, ed3[0]), B3 = corner(w.cx[hk3], w.cy[hk3], w.R, ed3[1]);
          ctx.moveTo(A3[0], A3[1]); ctx.lineTo(B3[0], B3[1]);
        }
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    // Military tiles outline on the military lens.
    if (ui.lens === "military") {
      ctx.strokeStyle = "#ffd5cf"; ctx.lineWidth = 2 / z; ctx.beginPath();
      for (var mi = 0; mi < vis.length; mi++) if (w.H.mil[vis[mi]]) hexPath(ctx, w.cx[vis[mi]], w.cy[vis[mi]], w.R * 0.8);
      ctx.stroke();
    }
    // Districts around cities.
    var showDistricts = rpx > 13 && ui.districts;
    if (showDistricts) {
      for (var di = 0; di < ui.districts.length; di++) {
        var dd = ui.districts[di];
        var X = w.cx[dd.k], Y = w.cy[dd.k];
        if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
        ctx.fillStyle = DISTRICT_COLORS[dd.name] || "#888"; ctx.globalAlpha = 0.9;
        ctx.beginPath(); hexPath(ctx, X, Y, w.R * 0.86); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(10,14,22,0.7)"; ctx.lineWidth = 1.5 / z; ctx.stroke();
        ctx.fillStyle = "#10151f"; ctx.font = "700 " + (w.R * 0.42) + "px 'Barlow Semi Condensed', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(DISTRICT_ABBR[dd.name] || "?", X, Y - (rpx > 28 ? w.R * 0.15 : 0));
        if (rpx > 28) { ctx.font = "600 " + (w.R * 0.17) + "px 'Barlow Semi Condensed', sans-serif"; ctx.fillText(dd.name, X, Y + w.R * 0.32); }
      }
    }
    // Resources and power plants.
    if (rpx > 11 && ui.icons) {
      for (var ri = 0; ri < vis.length; ri++) {
        var rk = vis[ri], res = w.m.rcode[w.H.res[rk]];
        if (res && RES_STYLE[res]) {
          var st = RES_STYLE[res], rx = w.cx[rk] - w.R * 0.42, ry = w.cy[rk] + w.R * 0.4;
          ctx.fillStyle = "rgba(10,14,22,0.75)"; ctx.beginPath(); ctx.arc(rx, ry, w.R * 0.25, 0, 7); ctx.fill();
          ctx.fillStyle = st[0]; ctx.beginPath(); ctx.arc(rx, ry, w.R * 0.19, 0, 7); ctx.fill();
          ctx.fillStyle = st[1]; ctx.font = "700 " + (w.R * 0.2) + "px 'Barlow Semi Condensed', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(st[2][0], rx, ry + w.R * 0.01);
        }
        var pw = w.H.pw[rk];
        if (pw >= 300) {
          var fuel = w.m.pcode[w.H.pf[rk]], px2 = w.cx[rk] + w.R * 0.42, py2 = w.cy[rk] + w.R * 0.4, rr = w.R * (0.14 + Math.min(0.14, Math.log10(pw) * 0.04));
          ctx.fillStyle = CIV.FUEL_COLORS[fuel] || "#999"; ctx.strokeStyle = "#0c1018"; ctx.lineWidth = 1 / z;
          ctx.beginPath(); ctx.moveTo(px2, py2 - rr * 1.2); ctx.lineTo(px2 + rr, py2 + rr * 0.8); ctx.lineTo(px2 - rr, py2 + rr * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        if (w.H.park[rk] && rpx > 16) {
          ctx.fillStyle = "#2f7a3a"; ctx.strokeStyle = "#e8f5d8"; ctx.lineWidth = 1 / z;
          var qx = w.cx[rk], qy = w.cy[rk] - w.R * 0.5;
          ctx.beginPath(); ctx.moveTo(qx, qy - w.R * 0.16); ctx.lineTo(qx + w.R * 0.14, qy + w.R * 0.12); ctx.lineTo(qx - w.R * 0.14, qy + w.R * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    }
    // Yield numbers.
    if (ui.yieldKey && rpx > 15) {
      ctx.font = "700 " + (w.R * 0.36) + "px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (var yi = 0; yi < vis.length; yi++) {
        var yk = vis[yi], yv = w.H[ui.yieldKey][yk];
        if (!yv || !w.isLand(yk)) continue;
        ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(yv, w.cx[yk] + 0.08 * w.R, w.cy[yk] + 0.08 * w.R);
        ctx.fillStyle = "#fff"; ctx.fillText(yv, w.cx[yk], w.cy[yk]);
      }
    }
    // Hover.
    if (ui.hover >= 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2 / z;
      ctx.beginPath(); hexPath(ctx, w.cx[ui.hover], w.cy[ui.hover], w.R * 0.95); ctx.stroke();
    }

    // Screen-space overlays: city banners and point features.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.banners = [];
    if (ui.points) this.drawPoints(ui);
    this.drawCities(ui);
  };

  Renderer.prototype.drawPoints = function (ui) {
    var ctx = this.ctx, w = this.w, self = this;
    ui.points.forEach(function (p) {
      var s = self.toScreen(w.fx(p.x), w.fy(p.y));
      if (s[0] < -20 || s[1] < -20 || s[0] > self.vw + 20 || s[1] > self.vh + 20) return;
      ctx.fillStyle = p.color; ctx.strokeStyle = "rgba(8,12,20,0.85)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(s[0], s[1], p.r, 0, 7); ctx.fill(); ctx.stroke();
    });
  };

  Renderer.prototype.drawCities = function (ui) {
    var ctx = this.ctx, w = this.w, cities = w.d.cities, z = this.cam.z, rpx = w.R * z;
    // How many cities to label depends on zoom.
    var limit = rpx < 3 ? 25 : rpx < 5 ? 60 : rpx < 8 ? 140 : rpx < 14 ? 320 : 524;
    var placed = [];
    var fs = Math.max(11, Math.min(15, 9 + rpx * 0.25));
    ctx.textBaseline = "middle";
    for (var i = 0; i < Math.min(limit, cities.length); i++) {
      var c = cities[i], k = c.hex, s = this.toScreen(w.cx[k], w.cy[k]);
      if (s[0] < -120 || s[1] < -40 || s[0] > this.vw + 120 || s[1] > this.vh + 40) continue;
      var big = i < 12, label = c.name;
      ctx.font = (big ? "700 " : "600 ") + fs + "px 'Barlow Semi Condensed', sans-serif";
      var tw = ctx.measureText(label).width, popTxt = CIV.fmt(c.pop, "people");
      ctx.font = "700 " + (fs - 2) + "px 'JetBrains Mono', monospace";
      var pw = ctx.measureText(popTxt).width + 10;
      var bw = tw + pw + 16, bh = fs + 9, bx = s[0] - bw / 2, by = s[1] - bh - Math.max(6, rpx * 0.6);
      var box = [bx - 2, by - 2, bx + bw + 2, by + bh + 2], clash = false;
      for (var j = 0; j < placed.length; j++) { var p = placed[j]; if (!(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3])) { clash = true; break; } }
      if (clash && ui.selCity !== i) continue;
      placed.push(box);
      var sel = ui.selCity === i, col = c.kind === "metro" ? "#e3b341" : "#9fb3c8";
      // City-centre marker.
      ctx.fillStyle = "#f4efe2"; ctx.strokeStyle = "#141821"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(s[0], s[1], Math.max(2.5, Math.min(6, rpx * 0.22)), 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = sel ? "rgba(60,46,12,0.96)" : "rgba(14,20,34,0.92)";
      roundRect(ctx, bx, by, bw, bh, 4); ctx.fill();
      ctx.strokeStyle = sel ? "#ffe27a" : "rgba(227,179,65,0.55)"; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
      ctx.fillStyle = col; roundRect(ctx, bx, by, pw, bh, 4); ctx.fill();
      ctx.fillStyle = "#16120a"; ctx.textAlign = "center"; ctx.fillText(popTxt, bx + pw / 2, by + bh / 2 + 0.5);
      ctx.fillStyle = "#f4efe2"; ctx.textAlign = "left"; ctx.font = (big ? "700 " : "600 ") + fs + "px 'Barlow Semi Condensed', sans-serif";
      ctx.fillText(label, bx + pw + 8, by + bh / 2 + 0.5);
      this.banners.push({ i: i, x0: bx, y0: by, x1: bx + bw, y1: by + bh });
    }
  };
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  Renderer.prototype.bannerAt = function (sx, sy) {
    for (var i = (this.banners || []).length - 1; i >= 0; i--) { var b = this.banners[i]; if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) return b.i; }
    return -1;
  };

  CIV.World = World;
  CIV.Renderer = Renderer;
})(window.CIV);
