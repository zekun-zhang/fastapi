// Visual eval: screenshots on phone landscape (844x390), phone portrait (390x844) and iPad landscape at the start,
// stuck before each obstacle type, the plane over a mountain and the end screen, plus automatic layout checks for
// each shot (vehicle fully on screen, above the buttons and below the top bar; the needed button pulses; mountain
// at least 2.5x the car's height). The pictures themselves are judged by looking at them (see EVAL.md).
// Usage: node teval.js [path/to/index.html]   Writes $OUT/eval-<device>-<shot>.png (default ./eval/)
const L = require('./lib'); const fs = require('fs'); const path = require('path');
const OUT = process.env.OUT || path.join(__dirname, 'eval'); fs.mkdirSync(OUT, { recursive: true });
const STUCK = [['water', 1], ['bridge', 14], ['sand', 11], ['mud', 14], ['mountain', 16]];
const NEED = { water: 'boat', bridge: 'bike', sand: 'truck', mud: 'monster', mountain: 'plane' };
(async () => {
  const b = await L.launch(); let ok = true; const rows = [];
  const check = (c, what) => { ok = ok && !!c; rows.push(`${c ? 'ok  ' : 'FAIL'} ${what}`); console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); };
  for (const dev of ['phone-landscape', 'phone-portrait', 'ipad-landscape']) {
    const { p, errs, ctx } = await L.open(b, dev, { html: process.argv[2], settings: { music: false } });
    const view = () => p.evaluate(() => window.__view());
    const shot = async (name) => { const f = path.join(OUT, `eval-${dev}-${name}.png`); await p.screenshot({ path: f }); return f; };
    const fits = (v, name, roofOk = true) => check(v.veh.x0 >= 0 && v.veh.x1 <= v.W && v.veh.y1 <= v.ctrlTop + 1 && (!roofOk || v.veh.y0 >= v.top - 2), `${dev} ${name}: vehicle fully visible, above the buttons and under the top bar (x ${Math.round(v.veh.x0)}..${Math.round(v.veh.x1)}, y ${Math.round(v.veh.y0)}..${Math.round(v.veh.y1)}, buttons at ${Math.round(v.ctrlTop)}, bar ${v.top})`);
    await shot('menu');
    for (const lv of [1, 37, 51]) {   // the start of a level, and two beach levels with the same kind of track
      await p.evaluate((i) => window.__play(i), lv - 1); await p.waitForTimeout(1600);
      await shot(`start-L${lv}`); if (lv === 1) fits(await view(), 'start');
    }
    for (const [type, lv] of STUCK) {
      await p.evaluate((i) => window.__play(i), lv - 1);
      const seg = (await p.evaluate(() => window.__course.segs)).find((s) => s.type === type);
      await p.evaluate((d) => window.__warp(d), seg.x0 - 14);
      const t0 = Date.now(); while (Date.now() - t0 < 6000 && !(await p.evaluate(() => window.__state().blocked))) await p.waitForTimeout(100);
      await p.waitForTimeout(900);
      await shot(`stuck-${type}`);
      const v = await view(), s = await p.evaluate(() => window.__state());
      fits(v, `stuck before ${type}`);
      const bb = v.bubble;
      check(bb && bb.y - bb.r >= v.top - 2 && bb.x - bb.r >= 0 && bb.x + bb.r <= v.W && bb.y + bb.r <= v.ctrlTop, `${dev} stuck before ${type}: picture of the needed vehicle in a bubble, not under the top bar ${bb ? Math.round(bb.x) + ',' + Math.round(bb.y) + ' r' + Math.round(bb.r) : 'none'}`);
      check(s.blocked && s.needType === type && await L.wantBtn(p) === NEED[type], `${dev} stuck before ${type}: the ${NEED[type]} button pulses`);
      if (type === 'mountain') {
        check((v.gy - v.peakY) / v.vehH >= 2.5 && v.peakY >= v.top * .4, `${dev} mountain ${((v.gy - v.peakY) / v.vehH).toFixed(1)}x the car's height, top in view`);
        await p.tap('.vbtn[data-v="plane"]', { force: true });
        const top = await p.evaluate((sg) => { const pr = window.__course.profile; let m = sg.x0; for (let d = sg.x0; d < sg.x1; d++) if (pr[d] > pr[m]) m = d; return m; }, seg);
        const t1 = Date.now(); while (Date.now() - t1 < 12000 && (await p.evaluate(() => window.__state().d)) < top - 1) await p.waitForTimeout(80);
        await shot('plane-over-mountain');
        fits(await view(), 'plane over the mountain');
      }
    }
    await p.evaluate(() => { window.__play(4); window.__warp(window.__course.finish - 8); });
    const t2 = Date.now(); while (Date.now() - t2 < 10000 && !(await L.endShown(p))) await p.waitForTimeout(150);
    await p.waitForTimeout(600);
    await shot('end');
    check(await L.endShown(p) && await p.evaluate(() => document.querySelector('#controls').hidden), `${dev} end screen shown, vehicle buttons hidden`);
    check(!errs.length, `${dev} no errors ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'eval-checks.txt'), rows.join('\n') + '\n');
  console.log('screenshots in', OUT);
  console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
