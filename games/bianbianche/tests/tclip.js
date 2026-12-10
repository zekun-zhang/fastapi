// Plays level 1 and checks the recorded voice clips and sound effects decode and play through Web Audio.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const THREE_JS = fs.readFileSync(path.join(__dirname, 'three/package/build/three.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('https://game.local/'); await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.__said = []; window.__clips = []; window.__tts = 0;
    const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = () => { window.__tts++; }; pr.cancel = () => {};
    const st = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer) window.__clips.push(this.buffer.duration.toFixed(2)); return st.apply(this, a); };
  });
  await p.click('.lvl[data-i="0"]', { force: true });
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    await p.waitForTimeout(250);
    const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
    if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
    if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
  }
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ said: window.__said, clips: window.__clips, tts: window.__tts }));
  console.log('said', JSON.stringify(r.said));
  console.log('buffers played', r.clips.length, JSON.stringify(r.clips), '| speechSynthesis fallbacks', r.tts);
  const ok = r.clips.length >= r.said.length && r.tts === 0 && errs.length === 0;
  console.log(ok ? 'PASS' : 'FAIL', 'errors', JSON.stringify(errs));
  await b.close();
})();
