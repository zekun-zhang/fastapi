const L = require('./lib2.js'); const { W } = L;
const log = (...a) => console.log(...a);
async function fresh(b) { const p = await L.open(b); await L.toWall(p); return p; }
const P = async (p) => JSON.stringify(await L.pos(p, 'wall'));
(async () => {
  const b = await L.chromium.launch();
  const only = process.argv[2];
  // A: ghost hold. A rests, B takes over (trial) and rests, C takes over; A drags to outline and lifts; C lifts, B lifts.
  if (!only || only === 'A') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    await L.dn(p, 1, 520, 150); await W(p, 1150);
    await L.dn(p, 2, 540, 150); await W(p, 100);
    log('A after 3 fingers wall', await P(p));
    await L.glide(p, 0, [500, 160], [370, 290], 8); log('A finger0 dragged to outline: wall', await P(p));
    await L.up(p, 0, 370, 290); await W(p, 300); log('A finger0 lifted: wall', await P(p), 'tWall on', await L.wallOn(p));
    await L.up(p, 2, 540, 150); await W(p, 200); await L.up(p, 1, 520, 150); await W(p, 300);
    log('A all lifted: wall', await P(p), 'state', await L.st(p));
    await L.clearSaid(p);
    for (let i = 0; i < 6; i++) { await L.clickBtn(p, 'crane'); await W(p, 900); }
    log('A 6 crane taps: said', JSON.stringify(await L.said(p)), 'wall', await P(p), 'state', await L.st(p));
    await L.clearSaid(p);
    for (let i = 0; i < 6; i++) { const w = await L.pos(p, 'wall'); await L.dn(p, 5, w[0], w[1] + 50); await W(p, 60); await L.up(p, 5, w[0], w[1] + 50); await W(p, 900); }
    log('A 6 plain taps on wall: said', JSON.stringify(await L.said(p)), 'wall', await P(p), 'state', await L.st(p));
    await W(p, 4000); log('A hand', await L.handOp(p));
    const done = await L.finishDrag(p); log('A finishes by drag:', done, 'errors', p._e.join('|'));
    await p.context().close();
  }
  // B: alternating moves old/new; check piece always under the moving finger that holds
  if (!only || only === 'B') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    log('B rest wall', await P(p));
    await L.dn(p, 1, 470, 140); await L.mv(p, 1, 474, 143); log('B new +5: wall', await P(p));
    await L.mv(p, 0, 490, 160); log('B old moves 10: wall (expect 490,105)', await P(p));
    await L.mv(p, 1, 480, 150); log('B new moves again (should be ignored): wall', await P(p));
    await L.mv(p, 0, 470, 170); log('B old moves: wall (expect 470,115)', await P(p));
    await L.mv(p, 1, 520, 150); log('B new drags far: wall', await P(p));
    await L.up(p, 1, 520, 150); await W(p, 300); log('B new lifts; state', await L.st(p), 'wall', await P(p));
    await L.mv(p, 0, 420, 200); log('B old moves after: wall', await P(p));
    await L.up(p, 0, 420, 200); await W(p, 2500); log('B old lifts; state', await L.st(p), 'said', JSON.stringify(await L.said(p)));
    log('B finishes', await L.finishDrag(p), p._e.join('|'));
    await p.context().close();
  }
  // C: takeover, old lifts, new drags 7 units and lifts
  if (!only || only === 'C') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    await L.dn(p, 1, 480, 150); await L.up(p, 0, 500, 160); await L.mv(p, 1, 485, 155); await W(p, 50);
    log('C old lifted, new +7: wall', await P(p)); await L.clearSaid(p);
    await L.up(p, 1, 485, 155); await W(p, 600); log('C new lifts: said', JSON.stringify(await L.said(p)), 'wall', await P(p));
    // D: new drags 7 then lifts with old still down -> old keeps; old then rests again and a third finger
    await L.dn(p, 0, 500, 160); await L.mv(p, 0, 470, 170); await W(p, 1150);
    await L.dn(p, 1, 470, 140); await L.mv(p, 1, 475, 145); await L.up(p, 1, 475, 145); await W(p, 50);
    log('D stray drag 7 lifted: wall', await P(p));
    await L.mv(p, 0, 440, 190); log('D old moves: wall (expect 440,~135)', await P(p));
    await L.mv(p, 0, 370, 290); await L.up(p, 0, 370, 290); await W(p, 2500); log('D placed? state', await L.st(p));
    log('D finishes', await L.finishDrag(p), p._e.join('|'));
    await p.context().close();
  }
  // E: pointercancel variants
  if (!only || only === 'E') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    await L.dn(p, 1, 480, 150); await L.cancel(p, 1, 480, 150); await L.mv(p, 0, 470, 170); log('E new cancelled, old moves: wall (expect 470,115)', await P(p));
    await W(p, 1150); await L.dn(p, 1, 480, 150); await L.cancel(p, 0, 470, 170); await L.glide(p, 1, [480, 150], [380, 290]); log('E old cancelled, new drags: wall', await P(p));
    await L.cancel(p, 1, 380, 290); await W(p, 2500); log('E new cancelled on outline: state', await L.st(p));
    log('E finishes', await L.finishDrag(p), p._e.join('|'));
    await p.context().close();
  }
  // F: takeover across wall->roof: new finger places the wall, old finger still down then moves/lifts during roof
  if (!only || only === 'F') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    await L.dn(p, 1, 480, 150); await L.glide(p, 1, [480, 150], [370, 290]); await L.up(p, 1, 370, 290); await W(p, 300);
    await L.glide(p, 0, [500, 160], [560, 120]); await W(p, 2500);
    log('F after wall, old finger moved over roof: roof', JSON.stringify(await L.pos(p, 'roof')), await L.st(p));
    await L.up(p, 0, 560, 120); await W(p, 400); log('F old lifts: roof', JSON.stringify(await L.pos(p, 'roof')), await L.st(p));
    // roof: rest + takeover + stray tap + old lifts on target
    await L.dn(p, 0, 560, 130); await L.glide(p, 0, [560, 130], [380, 195], 8); await W(p, 1150);
    await L.dn(p, 1, 400, 180); await W(p, 50); await L.up(p, 1, 400, 180); await W(p, 50);
    await L.up(p, 0, 380, 195); await W(p, 9000);
    log('F roof done fin', await L.fin(p), 'said', JSON.stringify(await L.said(p)), p._e.join('|'));
    await p.context().close();
  }
  // G: resting hold + 5 crane taps -> must not place; resting hold during autoPlace from 3 misses (new touch during tween)
  if (!only || only === 'G') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150); await L.clearSaid(p);
    for (let i = 0; i < 6; i++) { await L.clickBtn(p, 'crane'); await W(p, 1700); }
    log('G resting + 6 crane taps: wall', await P(p), await L.st(p), JSON.stringify(await L.said(p)), 'hand', await L.handOp(p));
    await L.up(p, 0, 500, 160); await W(p, 500);
    // 3 misses then touch during autoPlace
    for (let i = 0; i < 3; i++) { const w = await L.pos(p, 'wall'); await L.dn(p, 0, w[0], w[1] + 50); await L.glide(p, 0, [w[0], w[1] + 50], [600, 140]); await L.up(p, 0, 600, 140); await W(p, 400); }
    await W(p, 300); const w = await L.pos(p, 'wall'); log('G autoPlace running, wall', JSON.stringify(w));
    log('G down during autoPlace ->', await L.dn(p, 1, w[0], w[1] + 40)); await L.mv(p, 1, w[0] - 30, w[1] + 40); await W(p, 1500);
    await L.mv(p, 1, 200, 200); await L.up(p, 1, 200, 200); await W(p, 3000);
    log('G after autoPlace: state', await L.st(p), 'wall', await P(p), 'roof', JSON.stringify(await L.pos(p, 'roof')), 'said', JSON.stringify(await L.said(p)));
    log('G finishes', await L.finishDrag(p), p._e.join('|'));
    await p.context().close();
  }
  // H: hand hint shown while resting, then finger resumes dragging: is the hand still drawn over a live drag?
  if (!only || only === 'H') {
    const p = await fresh(b);
    await L.dn(p, 0, 560, 165); await L.glide(p, 0, [560, 165], [500, 160]); await W(p, 1150);
    await L.clickBtn(p, 'crane'); // ask: hint only (holding)
    await W(p, 200); const r = await L.evalHint;
    await W(p, 9500); // idle reminder → startHint while resting
    log('H hand while resting', await L.handOp(p));
    await W(p, 300);
    const samples = []; for (let i = 0; i < 12; i++) { await L.mv(p, 0, 500 - 10 * i, 160 + 8 * i); samples.push(await L.handOp(p)); await W(p, 100); }
    log('H hand during resumed drag', JSON.stringify(samples.map(s => s.split('@')[0])));
    await p.context().close();
  }
  await b.close();
})();
