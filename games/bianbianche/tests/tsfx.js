// Recorded car sounds (OpenGameArt CC0): the clips are embedded and decode, and the horn, bell, splash, mud and the
// engine loops play those recordings instead of the old Web Audio oscillators. Usage: node tsfx.js [path/to/index.html]
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const THREE_JS = fs.readFileSync(path.join(__dirname, 'three/package/build/three.min.js'), 'utf8');
const NEED = ['horn', 'bell', 'splash', 'mud', 'engine-race', 'engine-truck', 'engine-monster', 'engine-boat', 'engine-plane'];
const m = html.match(/const SFX_CLIPS = (\{.*?\});\n/);
const SFX = m ? JSON.parse(m[1]) : {};

async function play(b, level, settings) {
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript((s) => {
    try { localStorage.setItem('bianbianche-v3', JSON.stringify(s)); } catch (e) {}
    window.__sfx = []; window.__said = []; window.__loops = []; window.__osc = [];
    const st = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop && this.buffer) window.__loops.push({ dur: +this.buffer.duration.toFixed(2), a: this.loopStart, b: this.loopEnd }); return st.apply(this, a); };
    const os = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { window.__osc.push(this.type + ':' + Math.round(this.frequency.value)); return os.apply(this, a); };
  }, settings);
  await p.goto('https://game.local/'); await p.waitForTimeout(800);
  await p.click(`.lvl[data-i="${level - 1}"]`, { force: true });
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    await p.waitForTimeout(250);
    const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
    if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
    if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
  }
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => ({ sfx: window.__sfx, loops: window.__loops, osc: window.__osc }));
  await ctx.close();
  return { ...r, errs };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const fails = [];
  const check = (ok, what) => { console.log((ok ? '  ok   ' : '  FAIL ') + what); if (!ok) fails.push(what); };

  // 1. every car sound is embedded and decodes to real audio
  const missing = NEED.filter((k) => !SFX[k]);
  check(missing.length === 0, 'embedded clips present' + (missing.length ? ' (missing ' + missing.join(', ') + ')' : ''));
  if (!missing.length) {
    const p = await b.newPage();
    const durs = await p.evaluate(async (clips) => {
      const c = new OfflineAudioContext(1, 1, 32000), out = {};
      for (const [k, src] of Object.entries(clips)) {
        const bin = atob(src), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        try { out[k] = +(await c.decodeAudioData(u8.buffer)).duration.toFixed(2); } catch (e) { out[k] = 0; }
      }
      return out;
    }, Object.fromEntries(NEED.map((k) => [k, SFX[k]])));
    console.log('  decoded durations', JSON.stringify(durs));
    check(NEED.every((k) => durs[k] > .3 && durs[k] < 5), 'all clips decode, 0.3-5 s long');
    await p.close();
  }

  // 2. level 1 (road, river) with the engine switch on: horn, splash, car and boat engine loops, no oscillator engine
  const a = await play(b, 1, { sound: true });
  console.log('  level 1 sfx', JSON.stringify(a.sfx), '| loops', JSON.stringify(a.loops));
  check(['horn', 'splash', 'engine-race', 'engine-boat'].every((k) => a.sfx.includes(k)), 'level 1 plays horn, splash, race and boat engines');
  check(a.loops.length >= 2 && a.loops.every((l) => l.a >= .09 && l.b > l.a && l.b <= l.dur), 'engine loops are looping buffers inside their padding');
  check(!a.osc.some((o) => o.startsWith('sawtooth') || /^square:(392|494)$/.test(o)), 'no synthesized engine (sawtooth) or horn (square 392/494)');
  check(a.errs.length === 0, 'level 1 no errors ' + JSON.stringify(a.errs));

  // 3. level 14 (bridge, mud): the bike rings its bell, mud squelches, the monster truck has its own engine
  const c = await play(b, 14, { sound: true });
  console.log('  level 14 sfx', JSON.stringify(c.sfx));
  check(['bell', 'mud', 'engine-monster'].every((k) => c.sfx.includes(k)), 'level 14 plays bell, mud and monster engine');
  check(c.errs.length === 0, 'level 14 no errors ' + JSON.stringify(c.errs));

  // 4. defaults (engine switch off): recorded horn still plays, no engine loop
  const d = await play(b, 1, {});
  console.log('  defaults sfx', JSON.stringify(d.sfx));
  check(d.sfx.includes('horn') && !d.sfx.some((k) => k.startsWith('engine-')) && d.loops.length === 0, 'engine switch off: horn plays, no engine loop');
  // 5. sound effects switch off: no car sounds at all
  const e = await play(b, 1, { fx: false, sound: false });
  check(!e.sfx.some((k) => NEED.includes(k)), 'effects switch off: no car sounds ' + JSON.stringify(e.sfx));

  console.log(fails.length ? 'FAIL' : 'PASS', fails.length ? JSON.stringify(fails) : '');
  await b.close();
})();
