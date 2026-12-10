const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const out = []; const ok = (n, c, i = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const W = (p, ms) => p.waitForTimeout(ms);
const state = (p) => p.evaluate(() => [...document.querySelectorAll('.btn[data-v]')].map(b => b.dataset.v + ':' + (b.classList.contains('done') ? 'done' : b.classList.contains('next') ? 'next' : '-')).join(' '));
const rec = (p) => p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent(wrap); await W(p, 300); await rec(p);
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 1200);
  ok('level start speaks the first hint', (await p.evaluate(() => window.__said)).includes('点一点挖掘机，挖个地基坑'), JSON.stringify(await p.evaluate(() => window.__said)));
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  await p.evaluate(() => { window.__said = []; });
  for (let i = 0; i < 4; i++) { await p.tap('.btn[data-v="crane"]', { force: true }); await W(p, 700); }
  const said4 = await p.evaluate(() => window.__said);
  ok('repeated crane taps do not restart the hint', said4.filter(x => x.includes('拖')).length === 1, JSON.stringify(said4));
  ok('4 taps: wall still waiting', (await state(p)) === 'exc:done mixer:done crane:next');
  await p.tap('.btn[data-v="crane"]', { force: true }); await W(p, 3500);
  const placed = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return !s.querySelector('[data-k="tWall"]').classList.contains('on'); });
  ok('5th tap: crane comes to help and places the wall', placed && (await p.evaluate(() => window.__said)).includes('塔吊来帮忙啦！'), JSON.stringify(await p.evaluate(() => window.__said)));
  ok('no errors', errs.length === 0, errs.join('|'));
  await ctx.close(); await b.close(); console.log(out.join('\n'));
})();
