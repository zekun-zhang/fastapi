const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
// usage: node tspeed.js [path/to/index.html] [levels, default 43,47]
// Plays levels 43 (mountain, water, bridge, sand) and 47 (mountain, mud, bridge, water), switching to each wanted
// vehicle, and measures each vehicle's cruising speed on its own ground from the progress dot (world units per game
// second; the course length comes from the page's own makeCourse). Checks the order a child should see:
// bike < truck, monster < boat < race (road), plane; each step at least 5% apart.
const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8'), THREE_JS = fs.readFileSync(path.join(__dirname, 'three', 'package', 'build', 'three.min.js'), 'utf8');
const LV = (process.argv[3] || '43,47').split(',').map(Number);
const grab = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); return html.slice(a, b); };
const C = new Function([grab('function rng(seed)', '\n'), grab('function makeCourse', '/*LEVELS-START*/'), grab('const LEVELS', '/*LEVELS-END*/'), 'return { LEVELS, makeCourse };'].join('\n'))();
const VEH = { road: 'race', mountain: 'plane', water: 'boat', bridge: 'bike', sand: 'truck', mud: 'monster' };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 }); const p = await ctx.newPage();
  await p.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_JS }));
  await p.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await p.route('https://game.local/', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + html + '</body></html>' }));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://game.local/'); await p.waitForTimeout(800);
  const speeds = {};   // vehicle -> [segment medians]
  let finishedAll = true;
  for (const n of LV) {
    const course = C.makeCourse(C.LEVELS[n - 1]);
    if (!(await p.locator('#startOv').isVisible())) { await p.waitForTimeout(1100); await p.click('#pickBtn', { force: true }); await p.waitForTimeout(300); }
    // sample the progress dot every frame (Chrome serialises its left as calc(A% + Bpx), A% = progress), on the game's own clock (frame dt is capped at 50 ms, like the game)
    await p.evaluate(() => {
      window.__spd = []; let last = performance.now(), gt = 0;
      const tick = (now) => { gt += Math.min(.05, (now - last) / 1000); last = now; const m = /([\d.e-]+)%/.exec(document.querySelector('#meDot').style.left || ''); const on = document.querySelector('.vbtn.on'); window.__spd.push([gt, m ? m[1] / 100 : 0, on && on.dataset.v]); if (window.__spd.length < 1e5) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await p.click(`.lvl[data-i="${n - 1}"]`, { force: true });
    const t0 = Date.now();
    while (Date.now() - t0 < 150000) {
      await p.waitForTimeout(200);
      const want = await p.evaluate(() => { const b = document.querySelector('.vbtn.want'); return b && b.dataset.v; });
      if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
      if (await p.evaluate(() => !document.querySelector('#endOv').hidden)) break;
    }
    const fin = await p.evaluate(() => !document.querySelector('#endOv').hidden); finishedAll = finishedAll && fin;
    const S = (await p.evaluate(() => window.__spd)).map(([t, f, v]) => [t, f * course.finish, v]);
    await p.evaluate(() => { window.__spd.length = 1e5; });   // stop the sampler
    const line = [];
    for (const sg of course.segs) {
      if (sg.d0 >= course.finish) break;
      // only the vehicle made for this ground (on the road a child may stay on the bike); skip the first 9 units (switching and easing up to speed) and the last 3 (the next stretch's stop)
      const lo = sg.d0 + 9, hi = sg.d1 - 3, v = [];
      for (let i = 1; i < S.length; i++) {
        const [t1, d1, v1] = S[i - 1], [t2, d2, v2] = S[i];
        if (v1 === VEH[sg.type] && v2 === v1 && d1 >= lo && d2 <= hi && t2 - t1 > 1e-3 && d2 > d1) v.push((d2 - d1) / (t2 - t1));
      }
      if (v.length < 5) continue;
      const k = VEH[sg.type], m = median(v); (speeds[k] = speeds[k] || []).push(m); line.push(`${sg.type}/${k} ${m.toFixed(1)}`);
    }
    console.log(`level ${n}: finished ${fin} | ` + line.join(', '));
  }
  const sp = Object.fromEntries(Object.entries(speeds).map(([k, v]) => [k, median(v)]));
  console.log('cruising speed (units/s):', Object.entries(sp).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  let all = finishedAll && !errs.length;
  const slower = (a, c) => {
    const ok = sp[a] != null && sp[c] != null && sp[a] < sp[c] * .95;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${a} (${sp[a] && sp[a].toFixed(1)}) is slower than ${c} (${sp[c] && sp[c].toFixed(1)})`);
    all = all && ok;
  };
  slower('bike', 'truck'); slower('bike', 'monster'); slower('truck', 'boat'); slower('monster', 'boat'); slower('boat', 'race'); slower('boat', 'plane');
  console.log('errors', JSON.stringify(errs));
  console.log(all ? 'PASS' : 'FAIL');
  await b.close();
})();
