const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'), THREE_JS = fs.readFileSync(require('path').join(__dirname, 'three', 'package', 'build', 'three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://game.local/'); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
  await p.tap('#contBtn', { force: true });
  const prog = () => p.evaluate(() => document.querySelector('#meDot').style.left);
  const t0 = Date.now(); let tested = false;
  while (Date.now() - t0 < 150000) {
    await p.waitForTimeout(250);
    const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
    if (want === 'plane' && !tested) {
      tested = true;
      const a = await prog(); await p.waitForTimeout(6000); const b2 = await prog();
      await p.screenshot({ path: 'mtn-stuck.png' });
      const said = await p.evaluate(() => window.__said.filter(x => x.includes('山')));
      console.log((a === b2 ? 'PASS' : 'FAIL') + '  truck stays at the foot of the mountain for 6 s  — ' + a + ' → ' + b2 + ' | hints: ' + said.length);
      await p.tap('.vbtn[data-v="plane"]', { force: true }); await p.waitForTimeout(1500);
      await p.screenshot({ path: 'mtn-fly.png' });
      const c = await prog();
      console.log((c !== b2 ? 'PASS' : 'FAIL') + '  after switching to the plane it flies on  — ' + c);
      continue;
    }
    if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
    if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
  }
  console.log('finished', await p.evaluate(() => !document.querySelector('#endOv').hidden), '| errors', JSON.stringify(errs));
  await b.close();
})();
