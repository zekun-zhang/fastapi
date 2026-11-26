// Frontier: America — boot, input and render loop.
(function () {
  var canvas = document.getElementById("map"), mini = document.getElementById("minimap");
  var R = new FA.Renderer(canvas, mini), ui = new FA.UI(R);
  window.FA_UI = ui; // handy for debugging from the console

  function resize() { R.resize(); if (ui.g) R.clamp(); ui.dirty = true; }
  window.addEventListener("resize", resize);
  resize();

  // ---------- pointer: pan, pinch, click ----------
  var ptrs = {}, drag = null, pinch = null, lastTap = 0;
  function pos(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("pointerdown", function (e) {
    if (!ui.g) return;
    canvas.setPointerCapture(e.pointerId);
    var p = pos(e); ptrs[e.pointerId] = p;
    var ids = Object.keys(ptrs);
    if (ids.length === 2) {
      var a = ptrs[ids[0]], b = ptrs[ids[1]];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: R.cam.z, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 };
      drag = null;
    } else {
      drag = { x: p[0], y: p[1], cx: R.cam.x, cy: R.cam.y, moved: false, btn: e.button };
    }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!ui.g) return;
    var p = pos(e);
    if (ptrs[e.pointerId]) ptrs[e.pointerId] = p;
    if (pinch) {
      var ids = Object.keys(ptrs); if (ids.length < 2) return;
      var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      R.zoomAt((pinch.z * d / pinch.d) / R.cam.z, pinch.cx, pinch.cy); ui.dirty = true; return;
    }
    if (drag) {
      var dx = p[0] - drag.x, dy = p[1] - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; canvas.classList.add("dragging"); document.getElementById("tip").hidden = true; }
      if (drag.moved) { R.cam.x = drag.cx - dx / R.cam.z; R.cam.y = drag.cy - dy / R.cam.z; R.clamp(); ui.dirty = true; }
      return;
    }
    if (e.pointerType === "mouse") ui.hover(R.tileAtScreen(p[0], p[1]), e.clientX, e.clientY);
  });
  function up(e) {
    var p = pos(e), had = ptrs[e.pointerId];
    delete ptrs[e.pointerId];
    if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; drag = null; return; }
    canvas.classList.remove("dragging");
    if (drag && !drag.moved && had && e.type === "pointerup") {
      var idx = R.tileAtScreen(p[0], p[1]);
      if (e.pointerType !== "mouse") {
        // Touch: first tap on a new tile previews the route, second tap confirms.
        var u = ui.selUnit(), now = Date.now();
        if (u && idx !== u.idx && idx >= 0 && !(ui.st.hover === idx && now - lastTap < 4000) && !ui.g.attackTarget(u, idx) && ui.g.unitsAt(idx).every(function (x) { return x.owner !== u.owner; })) {
          ui.hover(idx, e.clientX, e.clientY); lastTap = now; drag = null; return;
        }
        document.getElementById("tip").hidden = true;
      }
      ui.click(idx, drag.btn === 2);
      ui.st.hover = -1;
    }
    drag = null;
  }
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", function () { document.getElementById("tip").hidden = true; });
  canvas.addEventListener("wheel", function (e) {
    if (!ui.g) return;
    e.preventDefault();
    var p = pos(e); R.zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); ui.dirty = true;
  }, { passive: false });

  // Minimap navigation.
  function miniJump(e) {
    if (!ui.g) return;
    var r = mini.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    R.cam.x = fx * R.worldW - R.vw / 2 / R.cam.z; R.cam.y = fy * R.worldH - R.vh / 2 / R.cam.z; R.clamp(); ui.dirty = true;
  }
  var miniDown = false;
  mini.addEventListener("pointerdown", function (e) { miniDown = true; mini.setPointerCapture(e.pointerId); miniJump(e); });
  mini.addEventListener("pointermove", function (e) { if (miniDown) miniJump(e); });
  mini.addEventListener("pointerup", function () { miniDown = false; });

  // ---------- buttons ----------
  document.getElementById("endTurn").onclick = function (e) { ui.endTurn(e.shiftKey); };
  document.getElementById("researchBtn").onclick = function () { if (ui.g) ui.showTech(); };
  document.getElementById("btnTech").onclick = function () { if (ui.g) ui.showTech(); };
  document.getElementById("btnDiplo").onclick = function () { if (ui.g) ui.showDiplo(); };
  document.getElementById("btnMenu").onclick = function () { if (ui.g) ui.showMenu(); };
  document.getElementById("zoomIn").onclick = function () { R.zoomAt(1.25, R.vw / 2, R.vh / 2); ui.dirty = true; };
  document.getElementById("zoomOut").onclick = function () { R.zoomAt(0.8, R.vw / 2, R.vh / 2); ui.dirty = true; };
  document.getElementById("modal").addEventListener("pointerdown", function (e) {
    if (e.target.id === "modal" && ui.g && !document.querySelector("#modalCard .start, #goNew")) ui.closeModal();
  });

  // ---------- keyboard ----------
  var keys = {};
  window.addEventListener("keydown", function (e) {
    if (!ui.g || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    var k = e.key;
    if (k === "Escape") { if (ui.modalOpen() && !document.querySelector("#modalCard .start")) ui.closeModal(); else if (ui.st.city !== null) ui.closeCity(); else ui.select(null); return; }
    if (ui.modalOpen()) return;
    if (k === "Enter") { e.preventDefault(); ui.endTurn(e.shiftKey || !ui.g.idleUnits(ui.st.viewer).length); return; }
    var lower = k.toLowerCase();
    if (lower === "n") { ui.nextUnit(); return; }
    if (k === " ") { e.preventDefault(); ui.unitAction("skip"); return; }
    if (lower === "f") { var u = ui.selUnit(); if (u) ui.unitAction(ui.g.isMil(u) ? "fort" : "sleep"); return; }
    if (lower === "b") { ui.unitAction("found"); return; }
    if (lower === "i") { ui.unitAction("work:farm"); return; }
    if (lower === "m") { var w = ui.selUnit(); if (w) { var o = ui.g.improvementFor(w.idx, w.owner); var pick = o.filter(function (x) { return x !== "farm"; })[0]; if (pick) ui.unitAction("work:" + pick); } return; }
    if (lower === "t") { ui.showTech(); return; }
    if (lower === "d") { ui.showDiplo(); return; }
    if (k === "+" || k === "=") { R.zoomAt(1.25, R.vw / 2, R.vh / 2); ui.dirty = true; return; }
    if (k === "-" || k === "_") { R.zoomAt(0.8, R.vw / 2, R.vh / 2); ui.dirty = true; return; }
    keys[lower] = true;
  });
  window.addEventListener("keyup", function (e) { keys[e.key.toLowerCase()] = false; });
  window.addEventListener("blur", function () { keys = {}; });

  // ---------- loop ----------
  var lastMini = 0;
  function frame() {
    if (ui.g) {
      var sp = 12 / R.cam.z, moved = false;
      if (keys.arrowleft) { R.cam.x -= sp; moved = true; }
      if (keys.arrowright) { R.cam.x += sp; moved = true; }
      if (keys.arrowup) { R.cam.y -= sp; moved = true; }
      if (keys.arrowdown) { R.cam.y += sp; moved = true; }
      if (moved) { R.clamp(); ui.dirty = true; }
      if (ui.dirty || R.floaters.length) {
        var anim = R.draw(ui.st);
        ui.dirty = anim;
        var now = Date.now();
        if (now - lastMini > 120) { R.drawMini(ui.st.viewer, ui.st.reveal); lastMini = now; }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- boot ----------
  function start(data) {
    if (data && data.save) {
      try { var g = new FA.Game().load(data.save); ui.bindGame(g); ui.startTurnUI(true); return; } catch (e) { /* fall through */ }
    }
    ui.showStart(true);
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return ui.g ? { save: ui.g.serialize() } : {}; });
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : {});
})();
