// Plays level 1 and checks every spoken line is a recorded clip that decodes and plays through Web Audio,
// and the browser's machine voice (speechSynthesis) is never used. Usage: node tclip.js [path/to/index.html]
const L = require('./lib');
(async () => {
  const b = await L.launch();
  const { p, errs } = await L.open(b, 'ipad-landscape', {
    html: process.argv[2],
    init: () => {
      window.__said = []; window.__clips = []; window.__tts = 0;
      if (window.speechSynthesis) { const pr = Object.getPrototypeOf(speechSynthesis); pr.speak = () => { window.__tts++; }; pr.cancel = () => {}; }
      const st = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer) window.__clips.push(this.buffer.duration.toFixed(2)); return st.apply(this, a); };
    },
  });
  await p.click('.lvl[data-i="0"]', { force: true });
  const r0 = await L.playToEnd(p, 90000);
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ said: window.__said, clips: window.__clips, tts: window.__tts }));
  console.log('finished', r0.finished, '| said', JSON.stringify(r.said));
  console.log('buffers played', r.clips.length, JSON.stringify(r.clips), '| speechSynthesis calls', r.tts);
  const ok = r0.finished && r.said.length >= 3 && r.clips.length >= r.said.length && r.tts === 0 && errs.length === 0;
  console.log(ok ? 'PASS' : 'FAIL', 'errors', JSON.stringify(errs));
  await b.close();
})();
