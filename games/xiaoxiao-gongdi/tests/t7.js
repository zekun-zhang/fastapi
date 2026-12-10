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
  const a = await S(p, 560, 165), m = await S(p, 520, 150), c = await S(p, 372, 292), other = await S(p, 600, 150);
  await T('touchStart', [{ x: a.x, y: a.y, id: 0 }]);
  for (let i = 1; i <= 4; i++) { await T('touchMove', [{ x: a.x + (m.x - a.x) * i / 4, y: a.y + (m.y - a.y) * i / 4, id: 0 }]); await W(p, 20); }
  // second finger taps the held wall 5 times
  let downs = 0; await p.evaluate(() => { window.__downs = 0; document.addEventListener('pointerdown', () => window.__downs++, true); });
  for (let i = 0; i < 5; i++) {
    const wpos = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const r = s.querySelector('[data-k="wall"] rect:nth-of-type(2)').getBoundingClientRect(); return { x: r.x + r.width * 0.8, y: r.y + r.height * 0.3 }; });
    await T('touchMove', [{ x: m.x, y: m.y, id: 0 }, { x: wpos.x, y: wpos.y, id: 1 + i }]); await W(p, 30);   // second finger down
    await T('touchMove', [{ x: m.x, y: m.y, id: 0 }]); await W(p, 120);                                    // second finger up (only finger 0 listed), first stays
  }
  downs = await p.evaluate(() => window.__downs);
  console.log(`${downs >= 5 ? 'PASS' : 'FAIL'}  second finger really pressed 5 times  — pointerdowns=${downs}`);
  // the first finger moves on: the wall must follow it (svg x of the finger = wall cx + grab offset)
  const f2 = await S(p, 430, 210);
  await T('touchMove', [{ x: f2.x, y: f2.y, id: 0 }]); await W(p, 100);
  const wcx = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return +s.querySelector('[data-k="wall"]').getAttribute('transform').match(/translate\(([-\d.]+)/)[1] + 100; });
  const follows = Math.abs(wcx - 430) < 3;   // grabbed at the wall centre-x, so cx tracks the finger x
  for (let i = 1; i <= 4; i++) { await T('touchMove', [{ x: f2.x + (c.x - f2.x) * i / 4, y: f2.y + (c.y - f2.y) * i / 4, id: 0 }]); await W(p, 20); }
  await T('touchEnd', []); await W(p, 2500);
  console.log(`${follows ? 'PASS' : 'FAIL'}  wall keeps following the first finger  — cx=${Math.round(wcx)}`);
  const placed = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return !s.querySelector('[data-k="tWall"]').classList.contains('on'); });
  console.log(`${placed ? 'PASS' : 'FAIL'}  second finger tapping a held wall doesn't steal it; first finger still lands it`);
  await b.close();
})();
