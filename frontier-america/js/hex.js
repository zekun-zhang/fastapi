// Hex grid helpers: pointy-top hexes, "odd-r" offset coordinates.
var FA = (typeof FA !== "undefined") ? FA : {};

FA.Hex = (function () {
  // Neighbour order: E, NE, NW, W, SW, SE (matches the edge table below).
  var EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  var ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  // Corner indices for the edge shared with neighbour d.
  // Corner i sits at angle (60*i - 30) degrees, screen y pointing down.
  var EDGE = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];
  var SQRT3 = Math.sqrt(3);

  function Grid(W, H) {
    this.W = W; this.H = H; this.N = W * H;
    this.nb = new Int32Array(this.N * 6);
    for (var i = 0; i < this.N; i++) {
      var c = i % W, r = (i / W) | 0, d = (r & 1) ? ODD : EVEN;
      for (var k = 0; k < 6; k++) {
        var cc = c + d[k][0], rr = r + d[k][1];
        this.nb[i * 6 + k] = (cc < 0 || rr < 0 || cc >= W || rr >= H) ? -1 : rr * W + cc;
      }
    }
    // Tiles within distance 3 of each tile: flat list of [idx, dist].
    this.near = new Array(this.N);
    for (var j = 0; j < this.N; j++) {
      var list = [], cj = j % W, rj = (j / W) | 0;
      for (var dr = -3; dr <= 3; dr++) {
        for (var dc = -4; dc <= 4; dc++) {
          var r2 = rj + dr, c2 = cj + dc;
          if (r2 < 0 || r2 >= H || c2 < 0 || c2 >= W) continue;
          var t = r2 * W + c2, dd = this.dist(j, t);
          if (dd <= 3) list.push(t, dd);
        }
      }
      this.near[j] = list;
    }
  }
  Grid.prototype.col = function (i) { return i % this.W; };
  Grid.prototype.row = function (i) { return (i / this.W) | 0; };
  Grid.prototype.neighbors = function (i) {
    var out = [];
    for (var k = 0; k < 6; k++) { var n = this.nb[i * 6 + k]; if (n >= 0) out.push(n); }
    return out;
  };
  Grid.prototype.nbDir = function (i, k) { return this.nb[i * 6 + k]; };
  Grid.prototype.cube = function (i) {
    var c = i % this.W, r = (i / this.W) | 0;
    var x = c - (r - (r & 1)) / 2;
    return [x, -x - r, r];
  };
  Grid.prototype.dist = function (a, b) {
    var A = this.cube(a), B = this.cube(b);
    return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2]));
  };
  // Tiles within distance <= r (r <= 3) of i, calls fn(idx, dist).
  Grid.prototype.forNear = function (i, r, fn) {
    var l = this.near[i];
    for (var k = 0; k < l.length; k += 2) if (l[k + 1] <= r) fn(l[k], l[k + 1]);
  };
  // Tiles within distance <= r for any r.
  Grid.prototype.range = function (i, r) {
    if (r <= 3) { var o = []; this.forNear(i, r, function (t) { o.push(t); }); return o; }
    var seen = {}, frontier = [i], out = [i]; seen[i] = 1;
    for (var s = 0; s < r; s++) {
      var nf = [];
      for (var f = 0; f < frontier.length; f++) {
        var ns = this.neighbors(frontier[f]);
        for (var n = 0; n < ns.length; n++) if (!seen[ns[n]]) { seen[ns[n]] = 1; nf.push(ns[n]); out.push(ns[n]); }
      }
      frontier = nf;
    }
    return out;
  };
  Grid.prototype.isAdj = function (a, b) {
    for (var k = 0; k < 6; k++) if (this.nb[a * 6 + k] === b) return true;
    return false;
  };
  // Pixel centre for hex size s (centre-to-corner).
  Grid.prototype.center = function (i, s) {
    var c = i % this.W, r = (i / this.W) | 0;
    return [s * SQRT3 * (c + 0.5 * (r & 1)) + s * SQRT3 / 2, s * 1.5 * r + s];
  };
  Grid.prototype.pixelToTile = function (px, py, s) {
    // Convert to axial using the standard pointy-top inverse, then round.
    var x = px - s * SQRT3 / 2, y = py - s;
    var q = (SQRT3 / 3 * x - 1 / 3 * y) / s, r = (2 / 3 * y) / s;
    var cx = q, cz = r, cy = -cx - cz;
    var rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
    var dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    var row = rz, col = rx + (rz - (rz & 1)) / 2;
    if (row < 0 || row >= this.H || col < 0 || col >= this.W) return -1;
    return row * this.W + col;
  };

  return { Grid: Grid, EDGE: EDGE, SQRT3: SQRT3 };
})();

// Seeded PRNG (mulberry32). State is a single uint32 stored in the game.
FA.rng = function (state) {
  var t = (state.s = (state.s + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

if (typeof module !== "undefined") module.exports = FA;
