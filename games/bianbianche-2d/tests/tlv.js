// Play levels to the finish from the level picker by tapping the pulsing button, on each device.
// Usage: node tlv.js [levels=1,14,16,100] [devices=ipad-landscape,phone-landscape,phone-portrait] [path/to/index.html]
const L = require('./lib');
const LV = (process.argv[2] || '1,14,16,100').split(',').map(Number);
const DEVS = (process.argv[3] || 'ipad-landscape,phone-landscape,phone-portrait').split(',');
(async () => {
  const b = await L.launch(); let ok = true;
  for (const dev of DEVS) {
    const { p, errs, ctx } = await L.open(b, dev, { html: process.argv[4] });
    await p.evaluate(() => { window.__said = []; });
    for (const n of LV) {
      if (!(await p.locator('#startOv').isVisible())) { await p.waitForTimeout(1100); await p.click('#pickBtn', { force: true }); await p.waitForTimeout(300); }
      await p.click(`.lvl[data-i="${n - 1}"]`, { force: true });
      const r = await L.playToEnd(p, 150000);
      const btns = await p.evaluate(() => [...document.querySelectorAll('.vbtn')].filter((x) => !x.hidden).map((x) => x.dataset.v).join(','));
      const title = await p.evaluate(() => document.querySelector('h1').textContent);
      // the buttons a level shows are exactly the vehicles its track needs (plus the racing car)
      const need = await p.evaluate(() => { const N = { water: 'boat', bridge: 'bike', mountain: 'plane', sand: 'truck', mud: 'monster' }, s = new Set(['race']); for (const g of window.__course.segs) if (N[g.type]) s.add(N[g.type]); return [...s].sort().join(','); });
      const good = r.finished && btns.split(',').sort().join(',') === need;
      ok = ok && good;
      console.log(`${good ? 'ok  ' : 'FAIL'} ${dev} level ${n}: ${title} | finished ${r.finished} in ${r.secs} s | switches ${r.switches} | buttons ${btns}`);
    }
    if (errs.length) { ok = false; console.log('  errors', JSON.stringify(errs)); }
    await ctx.close();
  }
  console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
