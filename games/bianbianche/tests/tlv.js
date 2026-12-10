const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'), THREE_JS = fs.readFileSync(require('path').join(__dirname, 'three/package/build/three.min.js'), 'utf8');
const LV = (process.argv[2] || '1,20,37,100').split(',').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('https://game.local/'); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
  await p.screenshot({ path: 'lv-menu.png' });
  for (const n of LV) {
    if (!(await p.locator('#startOv').isVisible())) { await p.waitForTimeout(1100); await p.click('#pickBtn', { force: true }); await p.waitForTimeout(300); }
    await p.click(`.lvl[data-i="${n - 1}"]`, { force: true });
    const t0 = Date.now(); let shot = false, sw = 0;
    while (Date.now() - t0 < 120000) {
      await p.waitForTimeout(250);
      const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
      if (want) { await p.tap(`.vbtn[data-v="${want}"]`, { force: true }); sw++; }
      if (!shot && Date.now() - t0 > (+process.env.SHOT || 7000)) { await p.screenshot({ path: `lv-${n}.png` }); shot = true; }
      if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
    }
    console.log(`level ${n}:`, await p.evaluate(() => document.querySelector('h1').textContent), '| finished', await p.evaluate(() => !document.querySelector('#endOv').hidden), 'in', Math.round((Date.now() - t0) / 1000), 's | switches', sw, '| buttons', await p.evaluate(() => [...document.querySelectorAll('.vbtn')].filter(b => !b.hidden).map(b => b.dataset.v).join(',')));
  }
  await p.click('#pickBtn', { force: true }); await p.waitForTimeout(1300); await p.click('#pickBtn', { force: true }); await p.waitForTimeout(400);
  await p.screenshot({ path: 'lv-menu-after.png' });
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
