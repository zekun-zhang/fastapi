const L = require('./lib.js');
const roofAt = (p) => L.pos(p, 'roof');
async function run(b, label, release) {
  const p = await L.open(b); await L.toWall(p);
  const a = await L.S(p, 560, 165);
  await L.touch(p, 'touchStart', [{ x: a.x, y: a.y, id: 0 }]);
  for (let i = 1; i <= 5; i++) { await L.touch(p, 'touchMove', [{ x: a.x + 15 * i, y: a.y - 5 * i, id: 0 }]); await L.W(p, 30); }
  await p.setViewportSize({ width: 700, height: 500 }); await L.W(p, 300);
  const sc = await p.evaluate(() => [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).getScreenCTM().a.toFixed(3));
  // a second finger / other hand taps the crane button while the first still holds the wall
  await L.clickBtn(p, 'crane'); await L.W(p, 4200);
  console.log(label, 'scale after rotate', sc, 'state', await L.st(p), 'wall', await L.pos(p, 'wall'), 'roof', await roofAt(p));
  // finger still down: move it
  const b2 = await L.S(p, 300, 200);
  for (let i = 1; i <= 6; i++) { await L.touch(p, 'touchMove', [{ x: b2.x + 10 * i, y: b2.y, id: 0 }]); await L.W(p, 30); }
  console.log('  after finger moves: wall', await L.pos(p, 'wall'));
  if (release === 'onTarget') { const t = await L.S(p, 370, 293); await L.touch(p, 'touchMove', [{ x: t.x, y: t.y, id: 0 }]); await L.W(p, 50); }
  await L.touch(p, 'touchEnd', []); await L.W(p, 3500);
  console.log('  after release(' + release + '): state', await L.st(p), 'fin', await L.fin(p), 'wall', await L.pos(p, 'wall'), 'roof', await roofAt(p), 'roofDisplay', await p.evaluate(() => [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')).querySelector('[data-k="roof"]').style.display));
  await L.W(p, 6000);
  console.log('  later: fin', await L.fin(p), 'said', JSON.stringify(await L.said(p)), 'errors', p._e.join('|'));
  await p.context().close();
}
(async () => { const b = await L.chromium.launch(); await run(b, 'A', 'offTarget'); await run(b, 'B', 'onTarget'); await b.close(); })();
