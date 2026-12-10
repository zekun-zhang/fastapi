const { chromium, devices } = require('playwright'); const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '..', 'index.html');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + fs.readFileSync(FILE, 'utf8') + '</body></html>';
const W = (p, ms) => p.waitForTimeout(ms);
const S = (p, x, y) => p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; }, [x, y]);
const wallCx = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return +s.querySelector('[data-k="wall"]').getAttribute('transform').match(/translate\(([-\d.]+)/)[1] + 100; });
async function toWall(b) {
  const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); const p = await ctx.newPage();
  await p.setContent(wrap); await W(p, 300);
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  const cdp = await ctx.newCDPSession(p); p.T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); return p;
}
(async () => {
  const b = await chromium.launch();
  // K7-1: jittering thumb (±1.5 px) for 1.5 s, then the other hand drags the wall onto the outline
  let p = await toWall(b);
  const th = await S(p, 640, 140);
  await p.T('touchStart', [{ x: th.x, y: th.y, id: 0 }]);
  for (let i = 0; i < 8; i++) { await p.T('touchMove', [{ x: th.x + (i % 2 ? 1.5 : -1.5), y: th.y, id: 0 }]); await W(p, 190); }
  const a = await S(p, 480, 165), c = await S(p, 290, 292);
  await p.T('touchMove', [{ x: th.x, y: th.y, id: 0 }, { x: a.x, y: a.y, id: 1 }]); await W(p, 30);
  for (let i = 1; i <= 8; i++) { await p.T('touchMove', [{ x: th.x + (i % 2 ? 1.5 : -1.5), y: th.y, id: 0 }, { x: a.x + (c.x - a.x) * i / 8, y: a.y + (c.y - a.y) * i / 8, id: 1 }]); await W(p, 25); }
  await p.T('touchEnd', []); await W(p, 2500);
  const placed = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return !s.querySelector('[data-k="tWall"]').classList.contains('on'); });
  console.log(`${placed ? 'PASS' : 'FAIL'}  K7-1: a jittering resting thumb doesn't block the other hand`);
  await p.context().close();
  // K7-3: child drags, pauses 1.2 s, a stray touch lands on the wall, then the child continues
  p = await toWall(b);
  const s0 = await S(p, 560, 165), m = await S(p, 520, 150);
  await p.T('touchStart', [{ x: s0.x, y: s0.y, id: 0 }]);
  for (let i = 1; i <= 4; i++) { await p.T('touchMove', [{ x: s0.x + (m.x - s0.x) * i / 4, y: s0.y + (m.y - s0.y) * i / 4, id: 0 }]); await W(p, 20); }
  await W(p, 1200);
  const stray = await S(p, 600, 130);
  await p.T('touchMove', [{ x: m.x, y: m.y, id: 0 }, { x: stray.x, y: stray.y, id: 1 }]); await W(p, 100);
  const m2 = await S(p, 470, 150);
  for (let i = 1; i <= 4; i++) { await p.T('touchMove', [{ x: m.x + (m2.x - m.x) * i / 4, y: m.y, id: 0 }, { x: stray.x, y: stray.y, id: 1 }]); await W(p, 30); }
  const cx = await wallCx(p);
  console.log(`${Math.abs(cx - 470) < 4 ? 'PASS' : 'FAIL'}  K7-3: after a pause, a stray touch doesn't steal the wall from the child  — cx=${Math.round(cx)}`);
  await p.T('touchEnd', []); await b.close();
})();
