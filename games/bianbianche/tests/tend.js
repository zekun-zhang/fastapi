// End screen: "下一关" is the big default button and starts the next level by itself after a countdown;
// "再开一次" sits below it as a small button, and choosing it cancels the countdown.
// Usage: node tend.js [path/to/index.html]   (default ../index.html; pass an old build to see it fail)
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const THREE_JS = fs.readFileSync(path.join(__dirname, 'three/package/build/three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://game.local/'); await p.waitForTimeout(800);
  const ok = []; const check = (name, cond, extra = '') => { ok.push(!!cond); console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };
  const title = () => p.evaluate(() => document.querySelector('h1').textContent);
  const endShown = () => p.evaluate(() => !document.querySelector('#endOv').hidden);
  async function playToEnd() {
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      await p.waitForTimeout(250);
      const want = await p.evaluate(() => { const x = document.querySelector('.vbtn.want'); return x && x.dataset.v; });
      if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
      if (await endShown()) return true;
    }
    return false;
  }

  await p.click('.lvl[data-i="0"]', { force: true });
  check('level 1 finishes', await playToEnd());
  const lay = await p.evaluate(() => {
    const n = document.querySelector('#nextBtn'), a = document.querySelector('#againBtn');
    const rn = n.getBoundingClientRect(), ra = a.getBoundingClientRect();
    return { nextBig: n.classList.contains('big') && !n.hidden, againSmall: !a.classList.contains('big'), againBelow: ra.top >= rn.bottom - 1, nextH: rn.height, againH: ra.height };
  });
  check('下一关 is the big default button', lay.nextBig);
  check('再开一次 is small and below it', lay.againSmall && lay.againBelow, JSON.stringify(lay));
  await p.screenshot({ path: 'end-phone.png' });
  check('countdown number shown', await p.evaluate(() => { const c = document.querySelector('#cdNum'); return !!c && /^[1-5]$/.test(c.textContent); }));
  await p.waitForTimeout(6500);   // don't touch anything
  check('next level starts by itself', !(await endShown()) && /第 2 关/.test(await title()), await title());

  check('level 2 finishes', await playToEnd());
  await p.waitForTimeout(1200);   // past the 1 s tap guard
  await p.click('#againBtn', { force: true }); await p.waitForTimeout(7000);
  check('再开一次 replays the same level and cancels the countdown', /第 2 关/.test(await title()) && !(await endShown()), await title());

  console.log(ok.every(Boolean) && !errs.length ? 'PASS' : 'FAIL', 'errors', JSON.stringify(errs));
  await b.close();
})();
