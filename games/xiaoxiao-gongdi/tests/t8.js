const { chromium } = require('playwright'); const fs = require('fs');
const FILE = process.argv[2] || require('path').join(__dirname, '..', 'index.html');
const wrap = '<!doctype html><html><head><meta charset="utf-8"></head><body>' + fs.readFileSync(FILE, 'utf8') + '</body></html>';
const W = (p, ms) => p.waitForTimeout(ms);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 640 } });
  await p.setContent(wrap); await W(p, 300);
  await p.evaluate(() => { window.__said = []; const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = (u) => window.__said.push(u.text); pr.cancel = () => {}; });
  await p.click('.card[data-level="road"]', { force: true }); await W(p, 200);
  await p.click('.btn[data-v="truck"]', { force: true }); await W(p, 300);       // wrong vehicle first
  await p.mouse.click(450, 120); await W(p, 4500);                               // a sky tap, then waits
  const said = await p.evaluate(() => window.__said);
  console.log(`${said.includes('点一点挖掘机，去挖土') ? 'PASS' : 'FAIL'}  wrong first tap: start hint still comes once the child pauses  — ${JSON.stringify(said)}`);
  await b.close();
})();
