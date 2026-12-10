const { chromium, devices } = require('playwright');
const fs = require('fs');
const GAME = require('path').join(__dirname, '..', 'index.html');
const html = fs.readFileSync(GAME, 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const results = [];
const ok = (name, cond, info='') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
async function fresh(b, opts = { viewport: { width: 900, height: 640 } }) {
  const ctx = await b.newContext(opts); const p = await ctx.newPage();
  p._errs = []; p.on('pageerror', e => p._errs.push(e.message)); p.on('console', m => m.type() === 'error' && p._errs.push(m.text()));
  await p.setContent(wrap); await p.waitForTimeout(300); return p;
}
const W = (p, ms) => p.waitForTimeout(ms);
const click = (p, sel) => p.click(sel, { force: true });
const vis = (p) => p.evaluate(() => [...document.querySelectorAll('#scene > svg')].findIndex(s => !s.hasAttribute('hidden')));
const attr = (p, k, a) => p.evaluate(([k, a]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const e = s.querySelector(`[data-k="${k}"]`); return a === 'style' ? e.style.transform : e.getAttribute(a); }, [k, a]);
const finished = (p) => p.evaluate(() => document.querySelector('#controls').classList.contains('finished'));
const btnState = (p) => p.evaluate(() => [...document.querySelectorAll('.btn[data-v]')].map(b => b.dataset.v + ':' + (b.classList.contains('done') ? 'done' : b.classList.contains('next') ? 'next' : '-')).join(' '));
async function toScreen(p, x, y) { return p.evaluate(([x, y]) => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM()); return [r.x, r.y]; }, [x, y]); }
async function drag(p, fx, fy, tx, ty) { const a = await toScreen(p, fx, fy), c = await toScreen(p, tx, ty); await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(a[0] + (c[0] - a[0]) * i / 12, a[1] + (c[1] - a[1]) * i / 12); await W(p, 25); } await p.mouse.up(); }
async function playRoad(p) { await click(p, '.btn[data-v="exc"]'); await W(p, 5000); await click(p, '.btn[data-v="truck"]'); await W(p, 7600); await click(p, '.btn[data-v="roller"]'); await W(p, 5300); }
async function playHouseToWall(p) { await click(p, '.btn[data-v="exc"]'); await W(p, 6600); await click(p, '.btn[data-v="mixer"]'); await W(p, 9800); }

(async () => {
  const b = await chromium.launch();
  // A. full playthroughs
  let p = await fresh(b);
  await click(p, '.card[data-level="road"]'); await W(p, 300);
  await playRoad(p);
  ok('road: end buttons hidden 1s into finale (K1)', !(await finished(p)));
  await p.screenshot({ path: 'road-finale.png' });
  await W(p, 5200);
  ok('road: end buttons shown after finale', await finished(p));
  await p.screenshot({ path: 'road-end.png' });
  await W(p, 1100); await click(p, '[data-end="home"]'); await W(p, 200);
  await click(p, '.card[data-level="house"]'); await W(p, 300);
  await playHouseToWall(p);
  await drag(p, 560, 165, 372, 292); await W(p, 3200);
  await drag(p, 560, 130, 370, 198); await W(p, 1200);
  ok('house: drag playthrough reaches finale', await p.evaluate(() => document.querySelector('[data-end]') && true) && (await attr(p, 'banner', 'opacity')) !== '0');
  ok('house: end buttons hidden during finale', !(await finished(p)));
  await W(p, 5000);
  ok('house: end buttons shown after finale', await finished(p));
  await p.screenshot({ path: 'house-end.png' });
  ok('A: no console errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close();

  // R1: poke, leave, re-enter, double tap excavator must not skip truck step
  p = await fresh(b);
  await click(p, '.card[data-level="road"]'); await W(p, 300);
  await click(p, '.btn[data-v="roller"]'); await W(p, 250);
  await click(p, '#backHome'); await W(p, 100); await click(p, '.card[data-level="road"]'); await W(p, 200);
  await click(p, '.btn[data-v="exc"]'); await W(p, 2300); await click(p, '.btn[data-v="exc"]'); await W(p, 3500);
  const st = await btnState(p);
  ok('R1: stale poke cannot skip a step', st === 'exc:done truck:next roller:-', st);
  await p.context().close();

  // R2: leave during truck dump, re-enter: scene must stay clean
  p = await fresh(b);
  await click(p, '.card[data-level="road"]'); await W(p, 300);
  await click(p, '.btn[data-v="exc"]'); await W(p, 5000); await click(p, '.btn[data-v="truck"]'); await W(p, 2200);
  await click(p, '#backHome'); await W(p, 100); await click(p, '.card[data-level="road"]'); await W(p, 4000);
  const bed = await attr(p, 'bed', 'transform'), pit = await attr(p, 'pitDirt', 'style'), bd = await attr(p, 'bedDirt', 'style'), tr = await attr(p, 'truck', 'transform');
  ok('R2: no stale animation after leaving mid-step', /rotate\(0 /.test(bed) && pit === 'scaleY(0)' && bd === 'scaleY(0)' && /translate\(0 0\)/.test(tr), `bed=${bed} pit=${pit} bedDirt=${bd} truck=${tr}`);
  // R1b leave during excavator too
  await click(p, '.btn[data-v="exc"]'); await W(p, 1500); await click(p, '#backHome'); await W(p, 100); await click(p, '.card[data-level="road"]'); await W(p, 4500);
  ok('R2b: leaving during excavator leaves bed empty', (await attr(p, 'bedDirt', 'style')) === 'scaleY(0)');
  await p.context().close();

  // R3/H2: leave during finale and re-enter: banner hidden, car/cat not crossing
  p = await fresh(b);
  await click(p, '.card[data-level="road"]'); await W(p, 300);
  await playRoad(p); await W(p, 300);
  await click(p, '#backHome'); await W(p, 100); await click(p, '.card[data-level="road"]'); await W(p, 3000);
  ok('R3: banner does not leak into next round', (await attr(p, 'banner', 'opacity')) === '0');
  ok('R3: finale car does not cross new round', /translate\(-900 0\)/.test(await attr(p, 'car', 'transform')), await attr(p, 'car', 'transform'));
  await p.context().close();

  // H3: leave during pour, re-enter house
  p = await fresh(b);
  await click(p, '.card[data-level="house"]'); await W(p, 300);
  await click(p, '.btn[data-v="exc"]'); await W(p, 6600); await click(p, '.btn[data-v="mixer"]'); await W(p, 2600);
  await click(p, '#backHome'); await W(p, 100); await click(p, '.card[data-level="house"]'); await W(p, 4000);
  const conc = await attr(p, 'concrete', 'style'), slab = await attr(p, 'slab', 'opacity'), pitH = await attr(p, 'pit', 'style');
  ok('H3: no concrete poured into fresh site', conc === 'scaleY(0)' && slab === '0' && pitH === 'scaleY(0)', `concrete=${conc} slab=${slab} pit=${pitH}`);

  // H1: rapid crane taps at wall step
  await click(p, '.btn[data-v="exc"]'); await W(p, 6600); await click(p, '.btn[data-v="mixer"]'); await W(p, 9800);
  for (let i = 0; i < 3; i++) { await click(p, '.btn[data-v="crane"]'); await W(p, 110); }  // 5 taps would call the crane to help
  await W(p, 1200);
  const wallT = await attr(p, 'wall', 'transform'); const cx = +wallT.match(/translate\(([-\d.]+)/)[1] + 100;
  ok('H1: rapid crane taps do not walk the wall away', Math.abs(cx - 560) < 2, `wall cx=${cx}`);

  // H4: drag right after a crane wiggle must land
  await click(p, '.btn[data-v="crane"]'); await W(p, 150);
  await drag(p, 560, 165, 372, 292); await W(p, 1600);
  ok('H4: drag during wiggle is not pulled away', (await btnState(p)) === 'exc:done mixer:done crane:next' && (await attr(p, 'tWall', 'class')).indexOf('on') < 0, await btnState(p));

  // P0-5: missed drop stays put; 3 misses → auto place
  await W(p, 1500);
  await drag(p, 560, 145, 640, 110); await W(p, 300);
  const roofT = await attr(p, 'roof', 'transform'); const rcx = +roofT.match(/translate\(([-\d.]+)/)[1] + 115;
  ok('P0-5: missed drop stays where released', Math.abs(rcx - 640) < 3, `roof cx=${rcx}`);
  ok('P0-5: miss does not count as done', (await attr(p, 'tRoof', 'class')).indexOf('on') >= 0);
  await drag(p, 640, 115, 610, 80); await W(p, 300);
  await drag(p, 610, 85, 645, 75); await W(p, 4500);
  ok('P0-5: third miss → crane places it', await p.evaluate(() => document.querySelector('[data-k="banner"]') && true) && (await attr(p, 'tRoof', 'class')).indexOf('on') < 0);
  ok('H: no console errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close();

  // P0-5: phone portrait → auto simple; tap crane places wall
  p = await fresh(b, { ...devices['iPhone 13'] });
  await p.tap('.card[data-level="house"]', { force: true }); await W(p, 300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await W(p, 6600); await p.tap('.btn[data-v="mixer"]', { force: true }); await W(p, 9800);
  const arrowShown = await p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return s.querySelector('[data-k="arrowPos"]').style.display !== 'none'; });
  await p.tap('.btn[data-v="crane"]', { force: true }); await W(p, 3800);
  ok('phone portrait: auto simple mode, tap places wall', arrowShown && (await btnState(p)) === 'exc:done mixer:done crane:next' && (await attr(p, 'tWall', 'class')).indexOf('on') < 0, await btnState(p));
  await p.screenshot({ path: 'phone-house.png' });
  ok('phone: no console errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close();

  await b.close();
  console.log(results.join('\n'));
})();
