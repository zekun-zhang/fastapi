const L = require('./lib2.js'); const { W } = L;
async function ghost(p) {
  await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
  await L.dn(p, 1, 520, 150); await W(p, 1150);
  await L.dn(p, 2, 540, 150); await W(p, 100);
  await L.up(p, 0, 500, 160); await L.up(p, 2, 540, 150); await L.up(p, 1, 520, 150); await W(p, 300);
}
(async () => {
  const b = await L.chromium.launch();
  for (const how of ['settings', 'resize']) {
    const p = await L.open(b); await L.toWall(p);
    await ghost(p);
    if (how === 'settings') await p.evaluate(() => document.querySelector('#set-simple').click());
    else await p.setViewportSize({ width: 420, height: 560 });
    await W(p, 500);
    const simple = await p.evaluate(() => [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).classList.contains('simple'));
    await L.clearSaid(p);
    for (let i = 0; i < 8; i++) { await L.clickBtn(p, 'crane'); await W(p, 1200); }
    for (let i = 0; i < 4; i++) { const w = await L.pos(p, 'wall'); await L.dn(p, 5, w[0], w[1] + 50); await W(p, 60); await L.up(p, 5, w[0], w[1] + 50); await W(p, 700); }
    // a real drag attempt
    const w = await L.pos(p, 'wall'); await L.dn(p, 6, w[0], w[1] + 50); await L.glide(p, 6, [w[0], w[1] + 50], [370, 290]); await L.up(p, 6, 370, 290);
    await W(p, 12000);
    console.log(how, 'simple', simple, 'state', await L.st(p), 'wall', JSON.stringify(await L.pos(p, 'wall')), 'fin', await L.fin(p), 'said', JSON.stringify(await L.said(p)), 'arrow', await L.arrow(p), 'errors', p._e.join('|'));
    await p.context().close();
  }
  // control: no ghost, settings simple, crane taps
  const p = await L.open(b); await L.toWall(p);
  await p.evaluate(() => document.querySelector('#set-simple').click()); await W(p, 300);
  await L.clickBtn(p, 'crane'); await W(p, 3500); console.log('control simple crane tap: state', await L.st(p));
  await p.context().close(); await b.close();
})();
