// End screen: "下一关" is the big default button and starts the next level by itself after a 5 s countdown;
// "再开一次" and "选关" sit below as small buttons; vehicle buttons are hidden; choosing 再开一次 cancels the countdown;
// the countdown pauses while settings are open; on level 100, 再开一次 is the big button and nothing counts down.
// Usage: node tend.js [path/to/index.html]
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const { p, errs } = await L.open(b, 'phone-landscape', { html: process.argv[2] });
  const ok = []; const check = (name, cond, extra = '') => { ok.push(!!cond); console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };
  const title = () => p.evaluate(() => document.querySelector('h1').textContent);

  await p.click('.lvl[data-i="0"]', { force: true });
  check('level 1 finishes', (await L.playToEnd(p, 90000)).finished);
  const lay = await p.evaluate(() => {
    const n = document.querySelector('#nextBtn'), a = document.querySelector('#againBtn');
    const rn = n.getBoundingClientRect(), ra = a.getBoundingClientRect();
    return { nextBig: n.classList.contains('big') && !n.hidden, againSmall: !a.classList.contains('big'), againBelow: ra.top >= rn.bottom - 1, ctrlHidden: document.querySelector('#controls').hidden };
  });
  check('下一关 is the big default button', lay.nextBig);
  check('再开一次 is small and below it', lay.againSmall && lay.againBelow, JSON.stringify(lay));
  check('vehicle buttons hidden on the end screen', lay.ctrlHidden);
  await p.screenshot({ path: 'end-phone.png' });
  check('countdown number shown', await p.evaluate(() => /^[1-5]$/.test(document.querySelector('#cdNum').textContent)));
  // open the parent settings for 3 s: the countdown must not run meanwhile
  await p.evaluate(() => { document.querySelector('#settings').hidden = false; });
  const c0 = await p.evaluate(() => document.querySelector('#cdNum').textContent); await p.waitForTimeout(3000);
  const c1 = await p.evaluate(() => document.querySelector('#cdNum').textContent);
  await p.evaluate(() => { document.querySelector('#settings').hidden = true; });
  check('countdown pauses while settings are open', c0 === c1 && await L.endShown(p), `${c0} -> ${c1}`);
  await p.waitForTimeout(6500);   // don't touch anything
  check('next level starts by itself', !(await L.endShown(p)) && /第 2 关/.test(await title()), await title());

  check('level 2 finishes', (await L.playToEnd(p, 90000)).finished);
  await p.waitForTimeout(1200);   // past the 1 s tap guard
  await p.click('#againBtn', { force: true }); await p.waitForTimeout(7000);
  check('再开一次 replays the same level and cancels the countdown', /第 2 关/.test(await title()) && !(await L.endShown(p)), await title());

  // last level: warp near the finish
  await p.evaluate(() => { window.__play(99); window.__warp(window.__course.finish - 8); });
  const t0 = Date.now(); while (Date.now() - t0 < 15000 && !(await L.endShown(p))) await p.waitForTimeout(200);
  const last = await p.evaluate(() => ({ nextHidden: document.querySelector('#nextBtn').hidden, againBig: document.querySelector('#againBtn').classList.contains('big') }));
  await p.waitForTimeout(6000);
  check('level 100: 再开一次 is the big button, no countdown', last.nextHidden && last.againBig && await L.endShown(p) && /第 100 关/.test(await title()), JSON.stringify(last));

  console.log(ok.every(Boolean) && !errs.length ? 'PASS' : 'FAIL', 'errors', JSON.stringify(errs));
  await b.close();
})();
