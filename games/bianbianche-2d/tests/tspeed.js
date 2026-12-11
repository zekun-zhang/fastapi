// Speed: the racing car on plain road drives slowly enough for a 3-year-old to follow (the parent asked
// "速度慢一点 太快了"), and the parent's 车速 setting (很慢 / 慢 / 中 / 快) changes it, saved, and live mid-level.
// Each vehicle has its own speed on its own ground (the parent: "比如自行车的速度很慢"): bike < big-wheel truck and
// monster truck < boat < racing car and plane. Measures how far a vehicle moves once it has sped up.
// Expected for the racing car on the road: 9 x 1.3 = 11.7 units/s x the setting (0.6 / 1 / 1.3 / 1.67).
// The old build (FAST 15 x 1.25 = 18.75, every other vehicle 15, no setting) must FAIL.
// Usage: node tspeed.js [path/to/index.html]
const L = require('./lib');
const BASE = 9 * 1.3, MAX_DEFAULT = 12.5;
// [vehicle, its ground, a level that has that ground]
const OWN = [['race', 'road', 1], ['plane', 'mountain', 16], ['boat', 'water', 1], ['truck', 'sand', 11], ['monster', 'mud', 14], ['bike', 'bridge', 14]];
const CHOICES = [['很慢', .6], ['慢', 1], ['中', 1.3], ['快', 1.67]];
(async () => {
  const b = await L.launch(); let ok = true;
  const check = (c, what) => { ok = ok && !!c; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); };
  // sample with the page's own clock so a slow test machine doesn't skew the number
  const measure = (p, ms) => p.evaluate((ms) => new Promise((res) => {
    const a = window.__state().d, t0 = performance.now();
    setTimeout(() => { const s = window.__state(); res({ a, b: s.d, v: (s.d - a) / ((performance.now() - t0) / 1000), veh: s.veh }); }, ms);
  }), ms);
  const choose = async (p, label) => {
    await p.evaluate(() => { document.querySelector('#settings').hidden = false; });
    const mult = CHOICES.find((c) => c[0] === label)[1];
    const btn = p.locator(`#speedSeg button[data-speed="${mult}"]`);
    const found = !!(await btn.count());
    if (found) await btn.click();
    await p.evaluate(() => { document.querySelector('#settings').hidden = true; }); return found;
  };
  // an existing player: saved settings from before the speed setting existed
  for (const dev of ['ipad-landscape', 'phone-portrait']) {
    const { p, errs, ctx } = await L.open(b, dev, { html: process.argv[2], settings: { music: false, friend: true, limit: 0 } });
    await p.click('.lvl[data-i="0"]', { force: true });
    await p.waitForTimeout(1500);                                     // past the speed-up
    const road = await p.evaluate(() => window.__course.segs.find((s) => s.type === 'road'));
    const r = await measure(p, 1000);
    check(r.veh === 'race' && r.b < road.x1 - 8, `${dev}: measured on plain road (d ${r.a.toFixed(1)}..${r.b.toFixed(1)}, road ends ${road.x1})`);
    check(r.v >= 6 && r.v <= MAX_DEFAULT, `${dev}: default cruising speed ${r.v.toFixed(1)} units/s (want 6..${MAX_DEFAULT})`);
    const pressed = await p.evaluate(() => { const b = document.querySelector('#speedSeg button[aria-pressed="true"]'); return b && b.textContent.trim(); });
    check(pressed === '慢', `${dev}: settings show 慢 as the default (${pressed})`);

    // each choice, set through the settings panel, then a fresh level 1
    for (const [label, mult] of CHOICES) {
      const found = await choose(p, label);
      await p.evaluate(() => window.__play(0)); await p.waitForTimeout(1300);
      const m = await measure(p, 500), want = BASE * mult;
      check(found && Math.abs(m.v - want) / want < .12 && m.b < road.x1 - 8, `${dev}: 车速 ${label}: ${m.v.toFixed(1)} units/s (want ${want.toFixed(1)})`);
    }
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('bianbianche2d-v1') || '{}').speed);
    check(saved === 1.67, `${dev}: choice saved (speed ${saved})`);

    // live: switch from 慢 to 快 mid-level; the level goes on from where it was
    await choose(p, '慢');
    await p.evaluate(() => window.__play(0)); await p.waitForTimeout(1200);
    const before = await measure(p, 300);
    await choose(p, '快'); await p.waitForTimeout(800);
    const after = await measure(p, 400);
    const title = await p.evaluate(() => document.querySelector('h1').textContent);
    check(after.a >= before.b && after.v > before.v * 1.45 && /第 1 关/.test(title), `${dev}: live change 慢 -> 快 mid-level: ${before.v.toFixed(1)} -> ${after.v.toFixed(1)} units/s, no restart (d ${before.b.toFixed(1)} -> ${after.a.toFixed(1)})`);
    await choose(p, '慢');

    // each vehicle on its own ground, at 慢: put it near the start of the longest stretch of that ground and let it speed up
    const v = {};
    for (const [veh, type, lv] of OWN) {
      await p.evaluate((i) => window.__play(i), lv - 1); await p.waitForTimeout(200);
      const seg = await p.evaluate((t) => window.__course.segs.filter((s) => s.type === t).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0], type);
      await p.evaluate(([veh, d]) => { document.querySelector(`.vbtn[data-v="${veh}"]`).click(); window.__warp(d); }, [veh, seg.x0 + .5]);
      await p.waitForTimeout(1100);
      const m = await measure(p, 400);
      v[veh] = m.v;
      check(m.veh === veh && m.b < seg.x1 - 6, `${dev}: ${veh} on ${type}: ${m.v.toFixed(1)} units/s (d ${m.a.toFixed(1)}..${m.b.toFixed(1)} in ${seg.x0}..${seg.x1})`);
    }
    const order = v.bike < Math.min(v.truck, v.monster) && Math.max(v.truck, v.monster) < v.boat && v.boat < Math.min(v.race, v.plane);
    check(order && v.bike < v.race * .55, `${dev}: bike < truck, monster < boat < racing car, plane; bike at most about half the racing car (${Object.entries(v).map(([k, x]) => `${k} ${x.toFixed(1)}`).join(', ')})`);
    check(!errs.length, `${dev}: no errors ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
