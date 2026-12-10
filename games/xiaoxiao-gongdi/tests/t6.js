const { chromium } = require('playwright'); const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '..', 'index.html');
const wrap = '<!doctype html><html><head><meta charset="utf-8"></head><body>' + fs.readFileSync(FILE, 'utf8') + '</body></html>';
const out = []; const ok = (n, c, i = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const W = (p, ms) => p.waitForTimeout(ms);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 640 } });
  await p.setContent(wrap); await W(p, 300);
  await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
  // early tap: no start hint over the vehicle
  await p.click('.card[data-level="road"]', { force: true }); await W(p, 200);
  await p.click('.btn[data-v="exc"]', { force: true }); await W(p, 1000);
  let said = await p.evaluate(() => window.__said);
  ok('early tap: no start hint after it', !said.includes('点一点挖掘机，去挖土'), JSON.stringify(said));
  // leave and re-enter quickly: start hint still spoken
  await p.click('#backHome', { force: true }); await W(p, 100);
  await p.click('.card[data-level="road"]', { force: true }); await W(p, 1000);
  await p.click('#backHome', { force: true }); await W(p, 100);
  await p.evaluate(() => { window.__said = []; });
  await p.click('.card[data-level="road"]', { force: true }); await W(p, 1000);
  said = await p.evaluate(() => window.__said);
  ok('quick re-enter: start hint spoken again', said.includes('点一点挖掘机，去挖土'), JSON.stringify(said));
  await b.close(); console.log(out.join('\n'));
})();
