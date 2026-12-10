const { chromium, devices } = require('playwright'); const fs = require('fs');
// usage: node tmtn.js [path/to/index.html]  (level 16, the first mountain level)
const html = fs.readFileSync(process.argv[2] || require('path').join(__dirname, '..', 'index.html'), 'utf8'), THREE_JS = fs.readFileSync(require('path').join(__dirname, 'three', 'package', 'build', 'three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://game.local/'); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
  await p.click('.lvl[data-i="15"]', { force: true });
  const prog = () => p.evaluate(() => document.querySelector('#meDot').style.left);
  const t0 = Date.now(); let tested = false, allOk = true;
  while (Date.now() - t0 < 150000) {
    await p.waitForTimeout(250);
    const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
    if (want === 'plane' && !tested) {
      tested = true;
      const a = await prog(); await p.waitForTimeout(6000); const b2 = await prog();
      const shot = await p.screenshot({ path: 'mtn-stuck.png' });
      // the mountain must fill a good part of the view: count rocky-brown pixels above the vehicle buttons
      const rock = await p.evaluate(async (src) => {
        const img = new Image(); img.src = src; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const h = Math.floor(img.height * .6), d = g.getImageData(0, 0, img.width, h).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (r > gg && gg > b && r - b > 30 && r < 200 && r > 70) n++; }
        return n / (img.width * h);
      }, 'data:image/png;base64,' + shot.toString('base64'));
      console.log((rock > .15 ? 'PASS' : 'FAIL') + '  mountain is big and rocky: ' + Math.round(rock * 100) + '% of the upper view');
      allOk = allOk && rock > .15;
      const said = await p.evaluate(() => window.__said.filter(x => x.includes('山')));
      allOk = allOk && a === b2;
      console.log((a === b2 ? 'PASS' : 'FAIL') + '  truck stays at the foot of the mountain for 6 s  — ' + a + ' → ' + b2 + ' | hints: ' + said.length);
      await p.tap('.vbtn[data-v="plane"]', { force: true }); await p.waitForTimeout(1500);
      await p.screenshot({ path: 'mtn-fly.png' });
      const c = await prog();
      allOk = allOk && c !== b2;
      console.log((c !== b2 ? 'PASS' : 'FAIL') + '  after switching to the plane it flies on  — ' + c);
      continue;
    }
    if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
    if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
  }
  const fin = await p.evaluate(() => !document.querySelector('#endOv').hidden);
  console.log('finished', fin, '| errors', JSON.stringify(errs));
  console.log(tested && allOk && fin && !errs.length ? 'PASS' : 'FAIL');
  await b.close();
})();
