const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
const THREE_JS = fs.readFileSync(require('path').join(__dirname, 'three', 'package', 'build', 'three.min.js'), 'utf8');
const MODE = process.argv[2] || 'follow';     // follow = switch when a button pulses; never = never switch
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  for (const [name, opts] of [['ipad', { ...devices['iPad (gen 7) landscape'] }], ['phone', { ...devices['iPhone 13'] }]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1 }); const p = await ctx.newPage();
    await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
    await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + html + '</body></html>' }));
    await p.goto('https://game.local/'); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
    await p.screenshot({ path: `3d-${name}-start.png` });
    await p.tap('#contBtn', { force: true });
    const t0 = Date.now(); let shots = 0, switches = 0;
    while (Date.now() - t0 < (MODE === 'never' ? 22000 : 150000)) {
      await p.waitForTimeout(250);
      if (MODE === 'follow') { const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; }); if (want) { await p.tap(`.vbtn[data-v="${want}"]`, { force: true }); switches++; } }
      if (shots < 5 && Date.now() - t0 > 4500 * (shots + 1)) { await p.screenshot({ path: `3d-${name}-${MODE}-${shots}.png` }); shots++; }
      if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
    }
    await p.screenshot({ path: `3d-${name}-${MODE}-end.png` });
    console.log(name, MODE, 'progress', await p.evaluate(() => document.querySelector('#meDot').style.left), 'finished', await p.evaluate(() => !document.querySelector('#endOv').hidden), 'in', Math.round((Date.now() - t0) / 1000), 's; switches', switches, '; errors', JSON.stringify(errs));
    console.log('  said:', JSON.stringify(await p.evaluate(() => window.__said)));
    await ctx.close();
  }
  await b.close();
})();
