// Builds the hex map of the contiguous United States from FA.GEO.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.MapGen = (function () {
  var G = FA.GEO;

  function pointInPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // Distance from point to polyline in "flattened" degrees (lon scaled by 0.8).
  function distToLine(lon, lat, pts) {
    var best = 1e9, px = lon * 0.8, py = lat;
    for (var i = 0; i < pts.length - 1; i++) {
      var ax = pts[i][0] * 0.8, ay = pts[i][1], bx = pts[i + 1][0] * 0.8, by = pts[i + 1][1];
      var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      var qx = ax + t * dx - px, qy = ay + t * dy - py, d = Math.sqrt(qx * qx + qy * qy);
      if (d < best) best = d;
    }
    return best;
  }

  // Smooth value noise.
  function makeNoise(seed) {
    var st = { s: seed >>> 0 }, perm = [];
    for (var i = 0; i < 512; i++) perm.push(FA.rng(st));
    function h(x, y) { return perm[((x * 73856093) ^ (y * 19349663)) & 511]; }
    function sm(t) { return t * t * (3 - 2 * t); }
    function v(x, y) {
      var x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
      var a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
    return function (x, y) { return (v(x, y) * 0.6 + v(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + v(x * 4.3 + 1, y * 4.3 + 9) * 0.1); };
  }

  function lonLatOf(W, H, i) {
    var c = i % W, r = (i / W) | 0, x = c + 0.5 * (r & 1);
    return [G.lonMin + (x + 0.5) / (W + 0.5) * (G.lonMax - G.lonMin),
            G.latMax - (r + 0.5) / H * (G.latMax - G.latMin)];
  }

  function tileAt(grid, lon, lat) {
    var W = grid.W, H = grid.H;
    var r = Math.round((G.latMax - lat) / (G.latMax - G.latMin) * H - 0.5);
    r = Math.max(0, Math.min(H - 1, r));
    var c = Math.round((lon - G.lonMin) / (G.lonMax - G.lonMin) * (W + 0.5) - 0.5 - 0.5 * (r & 1));
    c = Math.max(0, Math.min(W - 1, c));
    var best = r * W + c, bd = 1e9, cands = grid.range(best, 1);
    for (var k = 0; k < cands.length; k++) {
      var ll = lonLatOf(W, H, cands[k]), dx = (ll[0] - lon) * 0.8, dy = ll[1] - lat, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = cands[k]; }
    }
    return best;
  }

  function moisture(lon, lat) {
    var m;
    if (lon < -121.8 && lat > 41) m = 0.95;
    else if (lon < -120.6 && lat > 42.5) m = 0.72;
    else if (lon < -122.3 && lat > 37.5) m = 0.62;
    else if (lon < -104) {
      m = 0.2;
      if (lat > 44.5 && lon > -117.5) m = 0.38;
      if (lat > 46.5 && lon < -114) m = 0.6;
      if (lat < 37.2 && lon > -118.5) m = 0.08;
      if (lat < 35.5 && lon < -117) m = 0.3; // coastal SoCal scrub
    } else if (lon < -98) m = 0.3 + (lon + 104) / 6 * 0.25;
    else m = 0.55 + Math.min(0.35, (lon + 98) / 10 * 0.35);
    if (lat < 31 && lon < -97 && lon > -104) m -= 0.15; // south Texas brush
    return m;
  }

  function generate(seed, W, H) {
    var grid = new FA.Hex.Grid(W, H);
    var n1 = makeNoise(seed), n2 = makeNoise(seed + 101), n3 = makeNoise(seed + 977);
    var rs = { s: (seed * 2654435761) >>> 0 };
    var tiles = new Array(grid.N);
    for (var i = 0; i < grid.N; i++) {
      var ll = lonLatOf(W, H, i), lon = ll[0], lat = ll[1];
      var t = { t: "ocean", lon: +lon.toFixed(2), lat: +lat.toFixed(2), river: 0, res: null, imp: null, owner: -1, wc: -1, city: -1, v: +FA.rng(rs).toFixed(3) };
      tiles[i] = t;
      if (!pointInPoly(lon, lat, G.outline)) continue;
      var isLake = false;
      for (var l = 0; l < G.lakes.length; l++) if (pointInPoly(lon, lat, G.lakes[l])) { isLake = true; break; }
      if (isLake) { t.t = "lake"; continue; }

      var e = 0;
      for (var k = 0; k < G.ridges.length; k++) {
        var R = G.ridges[k], d = distToLine(lon, lat, R.pts);
        if (d < R.w) e = Math.max(e, R.h * (1 - d / R.w));
      }
      var nz = n1(lon / 2.2, lat / 2.2);
      e += (nz - 0.5) * 0.45;
      // Great Basin: basin-and-range hills.
      if (lon > -119.8 && lon < -112.5 && lat > 37 && lat < 42.2) e += (n3(lon * 0.9, lat * 0.9) - 0.35) * 0.9;

      var m = moisture(lon, lat) + (n2(lon / 3, lat / 3) - 0.5) * 0.3;
      var v2 = n3(lon / 1.3 + 40, lat / 1.3 + 40);

      if (e > 0.74) t.t = "mountains";
      else if (e > 0.47) t.t = "hills";
      else if (m < 0.2) t.t = "desert";
      else if (m < 0.38) t.t = (v2 > 0.72) ? "grassland" : "plains";
      else if (m < 0.56) t.t = (v2 > 0.55) ? "plains" : "grassland";
      else if (m > 0.85) t.t = (v2 < 0.3) ? "grassland" : "forest";
      else t.t = (v2 > 0.5) ? "forest" : "grassland";

      if (t.t !== "mountains" && t.t !== "hills") {
        if (lat > 45.3 && lon > -96 && v2 > 0.3) t.t = "forest";
        if (lon > -122.3 && lon < -119 && lat > 35 && lat < 40.4 && e < 0.4) t.t = "grassland";
        if (lat < 27.0 && lon > -81.9 && v2 > 0.35) t.t = "marsh";
        if (lat < 30.5 && lon > -94.2 && lon < -89 && v2 > 0.45) t.t = "marsh";
        if (lat < 31.2 && lat > 30.4 && lon > -82.7 && lon < -81.8) t.t = "marsh";
      }
    }

    // Water depth: shallow coast next to land.
    for (var a = 0; a < grid.N; a++) {
      if (tiles[a].t !== "ocean") continue;
      var ns = grid.neighbors(a);
      for (var b = 0; b < ns.length; b++) if (!FA.TERRAIN[tiles[ns[b]].t].water) { tiles[a].t = "coast"; break; }
    }

    // Rivers.
    var riverSegs = [], riverPaths = [], riverId = 0;
    Object.keys(G.rivers).forEach(function (name) {
      riverId++;
      var pts = G.rivers[name], seq = [];
      for (var p = 0; p < pts.length - 1; p++) {
        var steps = 24;
        for (var s = 0; s <= steps; s++) {
          var lo = pts[p][0] + (pts[p + 1][0] - pts[p][0]) * s / steps;
          var la = pts[p][1] + (pts[p + 1][1] - pts[p][1]) * s / steps;
          var ti = tileAt(grid, lo, la);
          if (seq[seq.length - 1] !== ti) seq.push(ti);
        }
      }
      // Bridge any gaps so consecutive tiles are adjacent.
      var path = [seq[0]];
      for (var q = 1; q < seq.length; q++) {
        var cur = path[path.length - 1], target = seq[q], guard = 0;
        while (cur !== target && !grid.isAdj(cur, target) && guard++ < 10) {
          var nbs = grid.neighbors(cur), best = nbs[0];
          for (var z = 0; z < nbs.length; z++) if (grid.dist(nbs[z], target) < grid.dist(best, target)) best = nbs[z];
          path.push(best); cur = best;
        }
        if (cur !== target) path.push(target);
      }
      // Remove kinks: drop a tile when its neighbours touch each other.
      for (var pass = 0; pass < 3; pass++) {
        for (var kk = 1; kk < path.length - 1; kk++) {
          if (grid.isAdj(path[kk - 1], path[kk + 1])) { path.splice(kk, 1); kk--; }
        }
      }
      riverPaths.push(path);
      for (var w = 0; w < path.length; w++) {
        var tt = tiles[path[w]];
        if (!FA.TERRAIN[tt.t].water) {
          tt.river = riverId;
          if (tt.t === "mountains") tt.t = "hills";
        }
        if (w > 0) {
          var A = path[w - 1], B = path[w];
          if (!FA.TERRAIN[tiles[A].t].water || !FA.TERRAIN[tiles[B].t].water) riverSegs.push([A, B]);
        }
      }
    });

    // Resources.
    for (var r = 0; r < grid.N; r++) {
      var T = tiles[r], x = T.lon, y = T.lat, ty = T.t, roll = FA.rng(rs);
      if (ty === "mountains" || ty === "lake" || ty === "ocean") continue;
      var res = null;
      if (ty === "coast") { if (roll < 0.09) res = "fish"; }
      else if ((ty === "plains" || ty === "grassland") && x > -103 && x < -89 && y > 36 && y < 48.5 && roll < 0.1) res = "wheat";
      else if ((ty === "plains" || ty === "grassland") && x > -106 && x < -95 && y > 27 && y < 46 && roll < 0.08) res = "cattle";
      else if ((ty === "desert" || ty === "plains" || ty === "grassland") && x > -104 && x < -93.5 && y > 27.5 && y < 37 && roll < 0.11) res = "oil";
      else if ((ty === "plains" || ty === "grassland") && y > 46 && x > -104.5 && x < -101 && roll < 0.08) res = "oil";
      else if ((ty === "hills" || ty === "forest") && x > -89 && x < -77.5 && y > 35.5 && y < 42 && roll < 0.16) res = "coal";
      else if ((ty === "hills" || ty === "plains") && x > -108.5 && x < -104 && y > 41 && y < 45 && roll < 0.12) res = "coal";
      else if (ty === "hills" && x < -118 && y > 35 && y < 41 && roll < 0.22) res = "gold";
      else if (ty === "hills" && x < -103 && roll < 0.05) res = "gold";
      else if (ty === "hills" && x < -104 && roll < 0.11) res = "silver";
      else if ((ty === "grassland" || ty === "plains") && y < 35.5 && x > -98 && roll < 0.14) res = "cotton";
      else if (ty === "forest" && (y > 44 || x < -120) && roll < 0.07) res = "timber";
      else if (ty === "plains" && roll < 0.025) res = "horses";
      else if (ty === "grassland" && roll < 0.015) res = "horses";
      else if (ty === "hills" && roll < 0.03) res = "silver";
      T.res = res;
    }
    return { tiles: tiles, riverSegs: riverSegs, riverPaths: riverPaths };
  }

  return { generate: generate, tileAt: tileAt, lonLatOf: lonLatOf };
})();

if (typeof module !== "undefined") module.exports = FA;
