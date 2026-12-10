const { chromium, devices } = require('playwright'); const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '..', 'index.html');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + fs.readFileSync(FILE, 'utf8') + '</body></html>';
const W = (p, ms) => p.waitForTimeout(ms);
const S = (p, x, y) => p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; }, [x, y]);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); const p = await ctx.newPage();
  await p.setContent(wrap); await W(p, 300);
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  const cdp = await ctx.newCDPSession(p); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // thumb rests on the right part of the wall and stays still
  const th = await S(p, 640, 140);
  await T('touchStart', [{ x: th.x, y: th.y, id: 0 }]); await W(p, 1500);
  // the other hand drags the wall from its left part to the outline
  const a = await S(p, 480, 165), c = await S(p, 290, 292);
  await p.evaluate(() => { window.__ev0 = []; ['pointerdown','pointerup','pointercancel'].forEach(t => document.addEventListener(t, e => window.__ev0.push(t + ':' + e.pointerId + ':' + (e.target.closest && e.target.closest('[data-k]') ? e.target.closest('[data-k]').dataset.k : '-')), true)); });
  await T('touchMove', [{ x: th.x, y: th.y, id: 0 }, { x: a.x, y: a.y, id: 1 }]); await W(p, 30);
  console.log('      events on second finger: ' + JSON.stringify(await p.evaluate(() => window.__ev0)));
  for (let i = 1; i <= 8; i++) { await T('touchMove', [{ x: th.x, y: th.y, id: 0 }, { x: a.x + (c.x - a.x) * i / 8, y: a.y + (c.y - a.y) * i / 8, id: 1 }]); await W(p, 25); }
  const wp = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return s.querySelector('[data-k="wall"]').getAttribute('transform'); });
  console.log('      wall before lift: ' + wp);
  await p.evaluate(() => { window.__ev = []; ['pointerdown','pointerup','pointercancel'].forEach(t => document.addEventListener(t, e => window.__ev.push(t + ':' + e.pointerId), true)); });
  await T('touchEnd', []); await W(p, 2500);   // both lift (CDP can't lift just one); the dragging finger's release places the wall
  console.log('      events on lift: ' + JSON.stringify(await p.evaluate(() => window.__ev)));
  const placed = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return !s.querySelector('[data-k="tWall"]').classList.contains('on'); });
  console.log(`${placed ? 'PASS' : 'FAIL'}  a resting thumb on the wall doesn't stop the other hand from placing it`);
  await b.close();
})();
