// Shared helpers for the 2D tests: open the game offline (the fonts link is answered with an empty stylesheet),
// on a given device, and play by tapping the pulsing (.vbtn.want) button.
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');

const DEVICES = {
  'phone-landscape': { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13 landscape'].userAgent },
  'phone-portrait': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent },
  'ipad-landscape': { ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 },
};
const gamePath = (p) => p || path.join(__dirname, '..', 'index.html');

async function launch(extra = []) { return chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', ...extra] }); }

async function open(b, device = 'ipad-landscape', { html, settings, init, initArg } = {}) {
  const src = fs.readFileSync(gamePath(html), 'utf8');
  const ctx = await b.newContext(DEVICES[device] || device); const p = await ctx.newPage();
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://fonts.gstatic.com/**', (r) => r.fulfill({ status: 404, body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + src + '</body></html>' }));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  if (settings) await p.addInitScript((s) => { try { localStorage.setItem('bianbianche2d-v1', JSON.stringify(s)); } catch (e) {} }, settings);
  if (init) await p.addInitScript(init, initArg);
  await p.goto('https://game.local/'); await p.waitForTimeout(500);
  return { p, ctx, errs };
}

const endShown = (p) => p.evaluate(() => !document.querySelector('#endOv').hidden);
const wantBtn = (p) => p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });

// tap whatever button pulses until the end screen shows; returns { finished, secs, switches }
async function playToEnd(p, ms = 120000) {
  const t0 = Date.now(); let switches = 0;
  while (Date.now() - t0 < ms) {
    await p.waitForTimeout(250);
    const want = await wantBtn(p);
    if (want) { await p.tap(`.vbtn[data-v="${want}"]`, { force: true }); switches++; }
    if (await endShown(p)) return { finished: true, secs: Math.round((Date.now() - t0) / 1000), switches };
  }
  return { finished: false, secs: Math.round((Date.now() - t0) / 1000), switches };
}

module.exports = { launch, open, playToEnd, endShown, wantBtn, DEVICES };
