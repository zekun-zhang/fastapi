const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const out = []; const ok = (n, c, i = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const W = (p, ms) => p.waitForTimeout(ms);
const S = (p, x, y) => p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return { x: r.x, y: r.y }; }, [x, y]);
const wallCx = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return +s.querySelector('[data-k="wall"]').getAttribute('transform').match(/translate\(([-\d.]+)/)[1] + 100; });
const state = (p) => p.evaluate(() => [...document.querySelectorAll('.btn[data-v]')].map(b => b.dataset.v + ':' + (b.classList.contains('done') ? 'done' : b.classList.contains('next') ? 'next' : '-')).join(' '));
async function setup(b) {
  const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); const p = await ctx.newPage(); p._e = []; p.on('pageerror', e => p._e.push(e.message));
  await p.setContent(wrap); await W(p, 300);
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  p._cdp = await ctx.newCDPSession(p); return p;
}
const touch = (p, type, pts) => p._cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
async function tdrag(p, from, to, id = 0, mid) {
  const a = await S(p, ...from), c = await S(p, ...to);
  await touch(p, 'touchStart', [{ x: a.x, y: a.y, id }]);
  for (let i = 1; i <= 8; i++) { await touch(p, 'touchMove', [{ x: a.x + (c.x - a.x) * i / 8, y: a.y + (c.y - a.y) * i / 8, id }]); await W(p, 20); }
  if (mid) await mid();
  await touch(p, 'touchEnd', []);
}
(async () => {
  const b = await chromium.launch();
  // N1: third miss + second finger poke → must not skip the roof
  let p = await setup(b);
  await tdrag(p, [560, 165], [640, 120]); await W(p, 400);
  await tdrag(p, [640, 125], [610, 90]); await W(p, 400);
  await tdrag(p, [610, 95], [645, 80], 0, async () => { await p.evaluate(() => document.querySelector('.btn[data-v="exc"]').click()); });
  // second finger keeps chasing the wall (wherever it is) and dropping it on the outline
  const wallPos = () => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const m = s.querySelector('[data-k="wall"]').getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)/); return [+m[1] + 100, +m[2] + 55]; });
  for (let t = 0; t < 3000; t += 150) { const w = await wallPos(); await tdrag(p, w, [370, 293], 1); await W(p, 60); }
  await W(p, 4000);
  const st = await state(p), fin = await p.evaluate(() => document.querySelector('#controls').classList.contains('finished'));
  const roofShown = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return s.querySelector('[data-k="roof"]').style.display !== 'none'; });
  const roofAt = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const m = s.querySelector('[data-k="roof"]').getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)/); return [+m[1] + 115, +m[2]]; });
  const roofPlaced = Math.abs(roofAt[0] - 370) < 2 && Math.abs(roofAt[1] - 158) < 2;
  ok('N1: two fingers cannot skip the roof step', st === 'exc:done mixer:done crane:next' ? roofShown : roofPlaced, `${st} finished=${fin} roof=${roofAt.map(Math.round)}`);
  out.push('      (said: ' + (await p.evaluate(() => (window.__log || []).join(',')))+ ')');
  ok('N1: no errors', p._e.length === 0, p._e.join('|'));
  await p.context().close();
  // N2: tap crane, then tap the wall ~480 ms later, 10 times
  p = await setup(b);
  for (let i = 0; i < 2; i++) {  // each cycle = 2 taps; 5 taps call the crane to help
    await p.tap('.btn[data-v="crane"]', { force: true }); await W(p, 480);
    const a = await S(p, (await wallCx(p)), 165); await touch(p, 'touchStart', [{ x: a.x, y: a.y, id: 0 }]); await touch(p, 'touchEnd', []); await W(p, 150);
  }
  await W(p, 1500);
  const cx = await wallCx(p);
  ok('N2: interrupted wiggles do not drift the wall', Math.abs(cx - 560) < 3, `cx=${cx}`);
  await p.context().close();
  await b.close(); console.log(out.join('\n'));
})();
