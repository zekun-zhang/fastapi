const { chromium, devices } = require('playwright'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'), THREE_JS = fs.readFileSync(require('path').join(__dirname, 'three', 'package', 'build', 'three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__osc = [];
    const AC = window.AudioContext; const orig = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () { const o = orig.call(this); const st = o.start.bind(o); o.start = (t) => { window.__osc.push(o.type + ':' + Math.round(o.frequency.value)); return st(t); }; return o; };
  });
  await p.goto('https://game.local/'); await p.waitForTimeout(600);
  await p.tap('#contBtn', { force: true }); await p.waitForTimeout(4000);
  const osc = await p.evaluate(() => window.__osc);
  const count = (pred) => osc.filter(pred).length;
  console.log('music notes (triangle/sine):', count(x => /^(triangle|sine)/.test(x)), '| engine sawtooth:', count(x => x.startsWith('sawtooth')), '| honk (square 392/494):', count(x => /^square:(392|494)$/.test(x)));
  // turn music off via settings: hold gear 3.2 s, click switch, close
  const g = await p.locator('.gear').boundingBox(); await p.mouse.move(g.x + 20, g.y + 20); await p.mouse.down(); await p.waitForTimeout(3300); await p.mouse.up();
  await p.click('#set-music'); await p.click('#setClose'); await p.waitForTimeout(500);
  const before = await p.evaluate(() => window.__osc.length); await p.waitForTimeout(2500); const after = await p.evaluate(() => window.__osc.length);
  console.log('after turning music off, new notes in 2.5 s:', after - before, '| errors', JSON.stringify(errs));
  await b.close();
})();
