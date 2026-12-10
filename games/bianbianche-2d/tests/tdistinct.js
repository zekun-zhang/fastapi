// Every course must look different. Loads levels 1-100, reads window.__course (the generated course's signature),
// builds a feature vector per level and compares every pair.
//
// Features and their distances (each about 0..1, summed):
//   profile  ground height along the course, resampled to 160 points (units/10), RMS difference
//   layout   which ground type is at each of 64 points along the course, share of points that differ
//   decor    histogram of decoration kinds, total-variation distance (0 = same mix, 1 = nothing in common),
//            plus the difference in how densely they're spaced
//   palette  sky top/bottom, far range, near hills, ground and sun colours, RMS difference (x2: colour is what a
//            child notices first)
//   bg       far range and near hills height outlines (64 points each, units/8) RMS, +0.5 if the far range style differs
//
// Two thresholds, both must hold for every pair:
//   MIN_DIST = 1.2 on the sum. Two levels with different tracks already get ~0.6-1.0 from profile + layout alone, so
//     1.2 asks for at least a few tenths more from what the generator adds (decorations, colours, background).
//   MIN_GEN = 0.45 on the generated part only (decor + palette + bg), for levels of the same theme. The designed
//     tracks can't make two same-theme levels look different by themselves; the generator must. 0.45 is about half
//     the decoration mix swapped, or a different far range style, or a clearly different time of day.
// Checked against a broken build where every level uses the seed of level 1 (node tdistinct.js --same-seed): that
// build must FAIL. Also checks that the same level always gives the same course.
// Usage: node tdistinct.js [--same-seed] [path/to/index.html]   Writes contact-sheet.png (all 100 previews), or $OUT/contact-sheet.png
const L = require('./lib'); const fs = require('fs'); const path = require('path');
const MIN_DIST = 1.2, MIN_GEN = 0.45;
const args = process.argv.slice(2), same = args.includes('--same-seed'), file = args.find((a) => !a.startsWith('--'));
(async () => {
  let html = file;
  if (same) {   // a deliberately broken build: every level uses the seed of level 1
    const src = fs.readFileSync(file || path.join(__dirname, '..', 'index.html'), 'utf8');
    const bad = src.replace('const seedOf = (n) => n * 7919 + 13;', 'const seedOf = (n) => 1 * 7919 + 13;');
    if (bad === src) throw new Error('seedOf not found');
    html = path.join(require('os').tmpdir(), 'bbc2d-same-seed.html'); fs.writeFileSync(html, bad);
  }
  const b = await L.launch();
  const { p, errs } = await L.open(b, { viewport: { width: 1000, height: 700 } }, { html, settings: { music: false, voice: false, fx: false } });
  const courses = await p.evaluate(() => { const out = []; for (let i = 0; i < 100; i++) { window.__play(i); out.push(window.__course); } return out; });
  const again = await p.evaluate(() => { window.__play(4); return window.__course; });
  const det = JSON.stringify(again) === JSON.stringify(courses[4]);

  const TYPES = ['road', 'water', 'bridge', 'sand', 'mud', 'mountain'];
  const KINDS = [...new Set(courses.flatMap((c) => c.decor.map((d) => d[0])))].sort();
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const feat = (c) => {
    const pr = c.profile, n = 160, prof = [], lay = [];
    for (let k = 0; k < n; k++) prof.push(pr[Math.round(k / (n - 1) * (pr.length - 1))] / 10);
    for (let k = 0; k < 64; k++) { const d = (k + .5) / 64 * c.finish; lay.push(TYPES.indexOf((c.segs.find((s) => d >= s.x0 && d < s.x1) || c.segs[c.segs.length - 1]).type)); }
    const hist = KINDS.map((k) => c.decor.filter((d) => d[0] === k).length / Math.max(1, c.decor.length));
    const dens = c.decor.length / (c.finish + 54);
    const pal = ['skyTop', 'skyBot', 'far', 'mid', 'grass', 'sun'].flatMap((k) => rgb(c.palette[k]));
    return { prof, lay, hist, dens, pal, far: c.far.h.map((x) => x / 8), mid: c.mid.h.map((x) => x / 8), farStyle: c.far.style };
  };
  const rms = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length);
  const parts = (A, B) => ({
    profile: rms(A.prof, B.prof),
    layout: A.lay.filter((x, i) => x !== B.lay[i]).length / A.lay.length,
    decor: A.hist.reduce((s, x, i) => s + Math.abs(x - B.hist[i]), 0) / 2 + Math.min(1, Math.abs(A.dens - B.dens) * 4),
    palette: 2 * rms(A.pal, B.pal),
    bg: rms(A.far, B.far) + rms(A.mid, B.mid) + (A.farStyle !== B.farStyle ? .5 : 0),
  });
  const F = courses.map(feat), pairs = [];
  for (let i = 0; i < 100; i++) for (let j = i + 1; j < 100; j++) { const pt = parts(F[i], F[j]); pairs.push({ i: i + 1, j: j + 1, d: Object.values(pt).reduce((a, b) => a + b, 0), pt }); }
  pairs.sort((a, b) => a.d - b.d);
  const med = pairs[Math.floor(pairs.length / 2)].d;
  console.log(`levels ${courses.length} | pairs ${pairs.length} | median distance ${med.toFixed(2)} | threshold ${MIN_DIST}${same ? ' | SAME-SEED BUILD' : ''}`);
  console.log('closest 5 pairs:');
  for (const q of pairs.slice(0, 5)) console.log(`  ${q.i} vs ${q.j}: ${q.d.toFixed(3)}  (${Object.entries(q.pt).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', ')})  ${courses[q.i - 1].theme}/${courses[q.j - 1].theme}`);
  const below = pairs.filter((q) => q.d < MIN_DIST);
  console.log(`pairs below ${MIN_DIST}: ${below.length}`);
  const gen = (q) => q.pt.decor + q.pt.palette + q.pt.bg;
  const sameTheme = pairs.filter((q) => courses[q.i - 1].theme === courses[q.j - 1].theme).sort((a, b) => gen(a) - gen(b));
  console.log(`closest 5 same-theme pairs on the generated part (decor + palette + bg), threshold ${MIN_GEN}:`);
  for (const q of sameTheme.slice(0, 5)) console.log(`  ${q.i} vs ${q.j}: ${gen(q).toFixed(3)}  ${courses[q.i - 1].theme}`);
  const belowGen = sameTheme.filter((q) => gen(q) < MIN_GEN);
  console.log(`same-theme pairs below ${MIN_GEN}: ${belowGen.length} of ${sameTheme.length}`);
  console.log(`same level twice gives the same course: ${det}`);

  // contact sheet: a whole-course overview of every level, 10 x 10
  const sheet = await p.evaluate(() => new Promise((res) => {
    const c = document.createElement('canvas'), w = 320, h = 120; c.width = w * 10; c.height = h * 10; const g = c.getContext('2d');
    let left = 100;
    for (let i = 0; i < 100; i++) { const im = new Image(); im.onload = () => { g.drawImage(im, (i % 10) * w, Math.floor(i / 10) * h); g.strokeStyle = '#fff'; g.strokeRect((i % 10) * w + .5, Math.floor(i / 10) * h + .5, w - 1, h - 1); if (--left === 0) res(c.toDataURL('image/png')); }; im.src = window.__preview(i, w, h); }
  }));
  const out = path.join(process.env.OUT || __dirname, same ? 'contact-sheet-same-seed.png' : 'contact-sheet.png');
  fs.writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64'));
  console.log('contact sheet:', out);
  const ok = !below.length && !belowGen.length && det && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', errs.length ? JSON.stringify(errs) : '');
  await b.close();
})();
