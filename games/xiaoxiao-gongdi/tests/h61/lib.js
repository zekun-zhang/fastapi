const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(process.env.GAME || require('path').join(__dirname, '..', '..', 'index.html'), 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const out = []; const ok = (n, c, i = '') => { const l = `${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`; out.push(l); console.log(l); };
const W = (p, ms) => p.waitForTimeout(ms);
const VIS = `[...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden'))`;
const S = (p, x, y) => p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; }, [x, y]);
const pos = (p, k) => p.evaluate((k) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const e = s.querySelector(`[data-k="${k}"]`); const m = (e.getAttribute('transform')||'').match(/translate\(([-\d.e]+) ([-\d.e]+)/); const W = { wall: 200, roof: 230 }; return m ? [+m[1] + (W[k]||0)/2, +m[2]] : null; }, k);
const st = (p) => p.evaluate(() => [...document.querySelectorAll('.btn[data-v]')].map(b => b.dataset.v + ':' + (b.classList.contains('done') ? 'done' : b.classList.contains('next') ? 'next' : '-')).join(' '));
const fin = (p) => p.evaluate(() => document.querySelector('#controls').classList.contains('finished'));
const handOp = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const h = s.querySelector('[data-k="hand"]'); return h.getAttribute('opacity') + '@' + h.getAttribute('transform'); });
const arrow = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const a = s.querySelector('[data-k="arrowPos"]'); return a.style.display === 'none' ? 'hidden' : a.getAttribute('transform'); });
const said = (p) => p.evaluate(() => window.__log.slice());
const clearSaid = (p) => p.evaluate(() => { window.__log.length = 0; });
async function open(b, dev = 'iPad (gen 7)', extra = {}) {
  const ctx = await b.newContext({ ...(typeof dev === 'string' ? devices[dev] : dev), ...extra }); const p = await ctx.newPage(); p._e = [];
  p.on('pageerror', e => p._e.push(e.message)); p.on('console', m => m.type() === 'error' && p._e.push(m.text()));
  await p.setContent(wrap);
  await p.evaluate(() => { window.__log = []; const P = Object.getPrototypeOf(speechSynthesis); P.speak = function (u) { window.__log.push(u.text); (window.__logT = window.__logT || []).push([Math.round(performance.now()), u.text]); }; P.cancel = function () {}; });
  await W(p, 300); p._cdp = await ctx.newCDPSession(p); return p;
}
async function toWall(p) {
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
}
const touch = (p, type, pts) => p._cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }).catch(e => { if (type !== 'touchEnd') throw e; });
async function down(p, at, id = 0, others = []) { const a = await S(p, ...at); await touch(p, 'touchStart', [...others, { x: a.x, y: a.y, id }]); return a; }
async function tdrag(p, from, to, id = 0, mid, steps = 8, end = true) {
  const a = await S(p, ...from), c = await S(p, ...to);
  await touch(p, 'touchStart', [{ x: a.x, y: a.y, id }]);
  for (let i = 1; i <= steps; i++) { await touch(p, 'touchMove', [{ x: a.x + (c.x - a.x) * i / steps, y: a.y + (c.y - a.y) * i / steps, id }]); await W(p, 20); }
  if (mid) await mid(c);
  if (end) await touch(p, 'touchEnd', []);
  return c;
}
const clickBtn = (p, v) => p.evaluate((v) => document.querySelector(`.btn[data-v="${v}"]`).click(), v);
const ptap = async (p, at) => { const a = await S(p, ...at); await touch(p, 'touchStart', [{ x: a.x, y: a.y, id: 9 }]); await touch(p, 'touchEnd', []); };
// complete remaining steps robustly by drag (iPad)
async function finishDrag(p) {
  for (let i = 0; i < 40; i++) {
    const s = await st(p); if (await fin(p)) return true;
    if (/crane:next/.test(s)) {
      const roofVis = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return s.querySelector('[data-k="roof"]').style.display !== 'none'; });
      const k = roofVis ? 'roof' : 'wall'; const pp = await pos(p, k);
      const T = k === 'wall' ? [370, 293] : [370, 198]; const off = k === 'wall' ? 55 : 40;
      await tdrag(p, [pp[0], pp[1] + off], T, 3); await W(p, 2500);
    } else { await W(p, 800); }
  }
  await W(p, 7000); return fin(p);
}
module.exports = { chromium, devices, ok, out, W, S, pos, st, fin, handOp, arrow, said, clearSaid, open, toWall, touch, down, tdrag, clickBtn, ptap, finishDrag };
