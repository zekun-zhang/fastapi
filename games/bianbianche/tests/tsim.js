// usage: node tsim.js [path/to/index.html]
// No browser: lifts the game's own rule code (TERRAIN, speeds, makeCourse, LEVELS, mountain profile, advance) out of
// index.html and drives all 100 levels at 60 fps, for the child (switches 0.5 s after the hint) and the friend car.
// Checks: every level finishes; a stop never passes the obstacle edge; the plane clears the mountain under it at every
// step of every mountain (the mesh in the lane, jitter included) and is well above each peak; how long each level takes.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const grab = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('not found: ' + from); return html.slice(a, b); };
const src = [
  grab('const TERRAIN', 'const hintOf'),
  grab('function rng(seed)', '\n', 0),
  grab('function makeCourse', '/*LEVELS-START*/'),
  grab('const LEVELS', '/*LEVELS-END*/'),
  grab('const segAt', '\n'),
  grab('const MTN_H', 'const WATER_Y'),
  grab('function advance', 'function setVeh'),
  'let course; return { LEVELS, makeCourse, advance, MTN_H, mtnH, mtnProfile, EDGE, FAST, TERRAIN, setCourse: (c) => { course = c; } };',
].join('\n');
const G = new Function(src)();
const DT = 1 / 60, PLANE_UP = 1.9 - .15;            // place(): plane y = ground + 1.9 + bob (±.15)
let ok = true, worstClear = Infinity, worstPeak = Infinity, overEdge = 0, slow = [];
const times = [];
G.LEVELS.forEach((lv, i) => {
  const course = G.makeCourse(lv); G.setCourse(course);
  const me = { d: 0, speed: 0, veh: 'race', blocked: false, need: null }, pal = { d: 2, speed: 0, veh: 'race', blocked: false, need: null };
  let t = 0, wait = 0, pwait = 0;
  while (me.d < course.finish && t < 600) {
    for (const [s, vmax, delay] of [[me, G.FAST, .5], [pal, G.FAST * .82, .8]]) {
      const cur = G.advance(s, DT, vmax), next = course.segs[course.segs.indexOf(cur) + 1];
      // a stop must end before the obstacle: never past next.d0 - EDGE on a vehicle that can't go there
      if (next && !G.TERRAIN[next.type].ok(s.veh) && s.d > next.d0 - G.EDGE + 1e-6) overEdge++;
      if (s.veh === 'plane' && cur.type === 'mountain') {
        const tt = (s.d - cur.d0) / (cur.d1 - cur.d0), mesh = G.MTN_H * G.mtnProfile(tt) + ((tt > .04 && tt < .96) ? .8 : 0);
        worstClear = Math.min(worstClear, G.mtnH(s.d) + PLANE_UP - mesh);
      }
      if (s.blocked) { if (s === me) wait += DT; else pwait += DT; } else if (s === me) wait = 0; else pwait = 0;
      if (s === me && wait > delay) { s.veh = s.need; wait = 0; }
      if (s === pal && pwait > delay) { s.veh = s.need; pwait = 0; }
    }
    t += DT;
  }
  for (const sg of course.segs) if (sg.type === 'mountain') worstPeak = Math.min(worstPeak, G.mtnH((sg.d0 + sg.d1) / 2) + PLANE_UP - G.MTN_H);
  if (me.d < course.finish) { ok = false; console.log('FAIL  level', i + 1, 'did not finish'); }
  times.push([t, i + 1]); if (t > 90) slow.push(`${i + 1}:${Math.round(t)}s`);
});
const mtnLevels = G.LEVELS.filter((l) => l.track.some(([ty]) => ty === 'mountain')).length;
console.log((overEdge === 0 ? 'PASS' : 'FAIL') + '  every stop ends before the obstacle edge (' + overEdge + ' frames past it)');
console.log((worstClear > .5 ? 'PASS' : 'FAIL') + `  plane clears the mountain under it in all ${mtnLevels} mountain levels: lowest gap ${worstClear.toFixed(2)}`);
console.log((worstPeak > 1 ? 'PASS' : 'FAIL') + `  plane is above every peak (MTN_H ${G.MTN_H}): lowest margin ${worstPeak.toFixed(2)}`);
console.log((ok ? 'PASS' : 'FAIL') + `  all ${G.LEVELS.length} levels finish; time per level (simulated, 0.5 s to switch) min ${Math.min(...times.map((x) => x[0])).toFixed(0)} s, max ${Math.max(...times.map((x) => x[0])).toFixed(0)} s, mean ${(times.reduce((a, b) => a + b[0], 0) / times.length).toFixed(0)} s` + (slow.length ? '; over 90 s: ' + slow.join(' ') : ''));
console.log('  slowest levels: ' + [...times].sort((a, b) => b[0] - a[0]).slice(0, 3).map(([t, n]) => n + ' (' + Math.round(t) + ' s)').join(', '));
const all = ok && overEdge === 0 && worstClear > .5 && worstPeak > 1;
console.log(all ? 'PASS' : 'FAIL');
process.exit(all ? 0 : 1);
