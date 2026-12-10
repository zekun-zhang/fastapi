const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const wrap = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>';
const out = []; const ok = (n, c, i = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
(async () => {
  const b = await chromium.launch();
  // F1: mash where the last vehicle was during and after the finale
  let ctx = await b.newContext({ viewport: { width: 900, height: 640 } }); let p = await ctx.newPage();
  await p.setContent(wrap); await p.waitForTimeout(300);
  await p.click('.card[data-level="road"]', { force: true }); await p.waitForTimeout(300);
  await p.click('.btn[data-v="exc"]', { force: true }); await p.waitForTimeout(5000);
  await p.click('.btn[data-v="truck"]', { force: true }); await p.waitForTimeout(7600);
  const box = await p.locator('.btn[data-v="roller"]').boundingBox();
  await p.click('.btn[data-v="roller"]', { force: true });
  const order = await p.evaluate(() => [...document.querySelectorAll('.btn.end')].map(b => b.dataset.end).join(','));
  ok('F1: 选工地 left, 再来一次 right', order === 'home,again', order);
  let left = false;
  for (let t = 0; t < 12000; t += 250) { await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(250); if (!(await p.locator('#play').isVisible())) { left = true; break; } }
  ok('F1: mashing the last-vehicle spot never sends the child home', !left);
  await ctx.close();
  // F2: iPad, tap crane on the wall step → the hint is the last thing said
  ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); p = await ctx.newPage();
  await p.setContent(wrap); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__said = []; const proto = Object.getPrototypeOf(window.speechSynthesis); proto.speak = function (u) { window.__said.push(u.text); }; proto.cancel = function () { window.__said.push('<cancel>'); }; });
  await p.tap('.card[data-level="house"]', { force: true }); await p.waitForTimeout(300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await p.waitForTimeout(6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await p.waitForTimeout(9800);
  const simple = await p.evaluate(() => [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).classList.contains('simple'));
  await p.evaluate(() => { window.__said = []; });
  await p.tap('.btn[data-v="crane"]', { force: true }); await p.waitForTimeout(1200);
  const said = await p.evaluate(() => window.__said.filter(x => x !== '<cancel>'));
  ok('F2: iPad drag mode active', !simple);
  ok('F2: crane tap speaks only the hint', said.length === 1 && said[0].includes('拖'), JSON.stringify(said));
  const outline = await p.evaluate(() => getComputedStyle([...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).querySelector('[data-k="tWall"]')).display);
  ok('F4: outline visible in drag mode', outline !== 'none', outline);
  await ctx.close();
  // F4: phone (auto simple) hides outline
  ctx = await b.newContext({ ...devices['iPhone 13'] }); p = await ctx.newPage();
  await p.setContent(wrap); await p.waitForTimeout(300);
  await p.tap('.card[data-level="house"]', { force: true }); await p.waitForTimeout(300);
  await p.tap('.btn[data-v="exc"]', { force: true }); await p.waitForTimeout(6600);
  await p.tap('.btn[data-v="mixer"]', { force: true }); await p.waitForTimeout(9800);
  const o2 = await p.evaluate(() => getComputedStyle([...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).querySelector('[data-k="tWall"]')).display);
  ok('F4: outline hidden in auto simple mode', o2 === 'none', o2);
  await ctx.close(); await b.close();
  console.log(out.join('\n'));
})();
