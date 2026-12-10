// Never switching: the racing car drives to the river and stays stuck at its edge; the hint repeats; the boat
// button pulses. Then switching to the pulsing button lets it go on. Phone landscape and portrait.
// Usage: node tnever.js [path/to/index.html]
const L = require('./lib');
(async () => {
  const b = await L.launch(); let ok = true;
  const check = (c, what) => { ok = ok && !!c; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); };
  for (const dev of ['phone-landscape', 'phone-portrait']) {
    const { p, errs, ctx } = await L.open(b, dev, { html: process.argv[2] });
    await p.evaluate(() => { window.__said = []; });
    await p.tap('#contBtn', { force: true });
    await p.waitForTimeout(9000);
    const a = await p.evaluate(() => window.__state());
    await p.waitForTimeout(11000);
    const s = await p.evaluate(() => window.__state()), c = await p.evaluate(() => window.__course.segs);
    const water = c.find((x) => x.type === 'water');
    const said = await p.evaluate(() => window.__said.filter((t) => t.includes('小河')));
    check(s.blocked && s.d === a.d, `${dev}: stuck for 11 s at d=${s.d.toFixed(2)} (was ${a.d.toFixed(2)})`);
    check(s.d < water.x0 && water.x0 - s.d < 3, `${dev}: stopped just before the river (edge at ${water.x0})`);
    check(said.length >= 3, `${dev}: river hint repeated ${said.length} times`);
    check(await L.wantBtn(p) === 'boat', `${dev}: the boat button pulses`);
    await p.tap('.vbtn[data-v="boat"]', { force: true }); await p.waitForTimeout(2000);
    const g = await p.evaluate(() => window.__state());
    check(g.d > s.d + 5 && g.veh === 'boat', `${dev}: after switching the boat sails on (d=${g.d.toFixed(1)})`);
    check(!errs.length, `${dev}: no errors ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
