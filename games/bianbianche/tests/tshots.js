// Screenshots for the visual eval (see tests/EVAL.md and the game-eval skill).
// Usage: node tshots.js <outdir> [path/to/index.html]
// Writes <device>-<moment>.png for: start, stuck before water/bridge/sand/mud/mountain, plane over the mountain, end screen.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(process.argv[3] || path.join(__dirname, '..', 'index.html'), 'utf8');
const THREE_JS = fs.readFileSync(path.join(__dirname, 'three/package/build/three.min.js'), 'utf8');
const DEVICES = { 'phone-land': devices['iPhone 13 landscape'], 'phone-port': devices['iPhone 13'], 'ipad-land': devices['iPad (gen 7) landscape'] };
const TERRAIN_OF = { boat: 'water', bike: 'bridge', truck: 'sand', monster: 'mud', plane: 'mountain' };
const PLAN = [[1, 'water'], [6, 'bridge'], [11, 'sand'], [14, 'mud'], [16, 'mountain']];   // first level that has each obstacle
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [dev, desc] of Object.entries(DEVICES)) {
    for (const [lv, target] of PLAN) {
      const ctx = await b.newContext({ ...desc, deviceScaleFactor: 1 }); const p = await ctx.newPage();
      await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
      await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
      p.on('pageerror', (e) => errs.push(`${dev} L${lv}: ${e.message}`));
      await p.goto('https://game.local/'); await p.waitForTimeout(800);
      await p.click(`.lvl[data-i="${lv - 1}"]`, { force: true });
      if (lv === 1) { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${dev}-start.png` }); }
      const t0 = Date.now(); let got = false;
      while (Date.now() - t0 < 60000 && !got) {
        await p.waitForTimeout(300);
        const want = await p.evaluate(() => { const x = document.querySelector('.vbtn.want'); return x && x.dataset.v; });
        if (!want) continue;
        if (TERRAIN_OF[want] === target) {
          await p.waitForTimeout(2500);   // let the vehicle settle at the edge
          await p.screenshot({ path: `${out}/${dev}-stuck-${target}.png` }); got = true;
          if (target === 'mountain') { await p.tap('.vbtn[data-v="plane"]', { force: true }); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/${dev}-plane-over.png` }); }
          if (lv === 1) {
            await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
            while (Date.now() - t0 < 90000 && !(await p.evaluate(() => !document.querySelector('#endOv').hidden))) {
              await p.waitForTimeout(300);
              const w = await p.evaluate(() => { const x = document.querySelector('.vbtn.want'); return x && x.dataset.v; });
              if (w) await p.tap(`.vbtn[data-v="${w}"]`, { force: true });
            }
            await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${dev}-end.png` });
          }
        } else await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
      }
      if (!got) errs.push(`${dev} L${lv}: never reached ${target}`);
      await ctx.close();
    }
  }
  const files = fs.readdirSync(out).filter((f) => f.endsWith('.png')).sort();
  console.log(files.length, 'screenshots in', out); console.log(files.join('\n'));
  console.log(errs.length ? 'FAIL ' + JSON.stringify(errs) : 'PASS');
  await b.close();
})();
