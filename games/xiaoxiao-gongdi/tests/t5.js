const { chromium, devices } = require('playwright'); const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '..', 'index.html');
const html = fs.readFileSync(FILE, 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const W = (p, ms) => p.waitForTimeout(ms);
const S = (p, x, y) => p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; }, [x, y]);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); const p = await ctx.newPage();
  await p.setContent(wrap); await W(p, 300);
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  const cdp = await ctx.newCDPSession(p); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const a = await S(p, 560, 165), c = await S(p, 372, 292);
  await T('touchStart', [{ x: a.x, y: a.y, id: 0 }]);
  for (let i = 1; i <= 8; i++) { await T('touchMove', [{ x: a.x + (c.x - a.x) * i / 8, y: a.y + (c.y - a.y) * i / 8, id: 0 }]); await W(p, 20); }
  await p.evaluate(() => document.querySelector('.btn[data-v="crane"]').click()); await W(p, 900);
  await T('touchEnd', []); await W(p, 2500);
  const placed = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return !s.querySelector('[data-k="tWall"]').classList.contains('on'); });
  console.log(`${placed ? 'PASS' : 'FAIL'}  holding the wall on the outline + crane tap → still lands`);
  await b.close();
})();
