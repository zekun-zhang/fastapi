// Level 16 (the first mountain): the car stops at the foot of a tall snowy mountain (at least 2.5 times the car's
// height on screen, its top in view, under the top bar at most a little), stays there, and the plane flies over it.
// Usage: node tmtn.js [path/to/index.html]   Screenshots: mtn-<device>-stuck.png, mtn-<device>-fly.png
const L = require('./lib');
(async () => {
  const b = await L.launch(); let ok = true;
  const check = (c, what) => { ok = ok && !!c; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); };
  for (const dev of ['ipad-landscape', 'phone-landscape', 'phone-portrait']) {
    const { p, errs, ctx } = await L.open(b, dev, { html: process.argv[2] });
    await p.evaluate(() => { window.__said = []; });
    await p.click('.lvl[data-i="15"]', { force: true });
    let tested = false; const t0 = Date.now();
    while (Date.now() - t0 < 150000) {
      await p.waitForTimeout(250);
      const want = await L.wantBtn(p);
      if (want === 'plane' && !tested) {
        tested = true;
        const a = await p.evaluate(() => window.__state()); await p.waitForTimeout(6000);
        const s = await p.evaluate(() => window.__state()), v = await p.evaluate(() => window.__view());
        const seg = (await p.evaluate(() => window.__course.segs)).find((x) => x.type === 'mountain' && x.x0 > a.d);
        await p.screenshot({ path: `mtn-${dev}-stuck.png` });
        check(a.d === s.d && s.d < seg.x0 && seg.x0 - s.d < 3, `${dev}: stays at the foot for 6 s (d=${s.d.toFixed(2)}, foot ${seg.x0})`);
        const tall = (v.gy - v.peakY) / v.vehH;
        check(v.peakY !== null && tall >= 2.5, `${dev}: mountain on screen is ${tall.toFixed(1)}x the car's height`);
        check(v.peakY >= v.top * .4, `${dev}: snowy top in view (peak at y=${Math.round(v.peakY)}, top bar ends ${v.top})`);
        check(v.veh.y1 <= v.ctrlTop + 1 && v.veh.x0 >= 0, `${dev}: car fully above the buttons (bottom ${Math.round(v.veh.y1)} <= ${Math.round(v.ctrlTop)})`);
        // rock pixels: the mountain fills a good part of the picture
        const shot = await p.screenshot();
        const rock = await p.evaluate(async (src) => {
          const img = new Image(); img.src = src; await img.decode();
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, img.width, img.height).data; let n = 0;
          for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], bb = d[i + 2]; if (r > 70 && r < 200 && r >= gg && gg >= bb && r - bb > 15 && r - bb < 90) n++; }
          return n / (img.width * img.height);
        }, 'data:image/png;base64,' + shot.toString('base64'));
        check(rock > .08, `${dev}: rocky mountain covers ${Math.round(rock * 100)}% of the screen`);
        await p.tap('.vbtn[data-v="plane"]', { force: true });
        // fly to the highest point and check the plane is above the mountain there
        const top = await p.evaluate((sg) => { const pr = window.__course.profile; let m = sg.x0; for (let d = sg.x0; d < sg.x1; d++) if (pr[d] > pr[m]) m = d; return { d: m, h: pr[m] }; }, seg);
        const t1 = Date.now(); while (Date.now() - t1 < 15000 && (await p.evaluate(() => window.__state().d)) < top.d) await p.waitForTimeout(100);
        const f = await p.evaluate(() => window.__state());
        await p.screenshot({ path: `mtn-${dev}-fly.png` });
        const fv = await p.evaluate(() => window.__view());
        check(fv.veh.y0 >= fv.top - 2 && fv.veh.y1 <= fv.ctrlTop, `${dev}: the plane stays between the top bar and the buttons (${Math.round(fv.veh.y0)}..${Math.round(fv.veh.y1)}, bar ${fv.top})`);
        check(f.veh === 'plane' && f.y > top.h + .5, `${dev}: plane flies over the peak (plane at ${f.y.toFixed(1)}, peak ${top.h})`);
        continue;
      }
      if (want) await p.tap(`.vbtn[data-v="${want}"]`, { force: true });
      if (await L.endShown(p)) break;
    }
    check(tested && await L.endShown(p), `${dev}: level 16 finished`);
    const hints = await p.evaluate(() => window.__said.filter((x) => x.includes('山')).length);
    check(hints >= 1, `${dev}: mountain hint said ${hints} times`);
    check(!errs.length, `${dev}: no errors ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
