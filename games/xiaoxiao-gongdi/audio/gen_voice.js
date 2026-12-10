// Generate every spoken line of 小小工地 with edge-tts (zh-CN-XiaoxiaoNeural, rate -10%) as small MP3s.
// Files are named by a hash of their text, so editing a line only remakes that line.
// The lines are every Chinese string literal in the game's script, minus UI-only labels.
// Usage: EDGE_TTS=<path to edge-tts> FORCE=1 node gen_voice.js ../index.html voice   (see games/bianbianche/audio/README.md)
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
// Chinese voice: edge-tts zh-CN-XiaoxiaoNeural (needs speech.platform.bing.com). VOICE_ENGINE=kokoro uses the old
// hyperframes/Kokoro zf_xiaobei path. Existing files are kept unless FORCE=1.
const ENGINE = process.env.VOICE_ENGINE || 'edge', FORCE = !!process.env.FORCE;
function tts(text, out) {
  if (ENGINE === 'kokoro') {
    execFileSync('npx', ['-y', 'hyperframes@0.10.29', 'tts', text, '--voice', 'zf_xiaobei', '--speed', '0.9', '-o', out], { stdio: 'ignore' });
    return;
  }
  const args = ['--voice', 'zh-CN-XiaoxiaoNeural', '--rate=-10%', '--text', text, '--write-media', out];
  if (process.env.HTTPS_PROXY) args.unshift('--proxy', process.env.HTTPS_PROXY);
  for (let i = 0; ; i++) {
    try { execFileSync(process.env.EDGE_TTS || 'edge-tts', args, { stdio: 'ignore' }); return; }
    catch (e) { if (i >= 3) throw e; execFileSync('sleep', ['2']); }
  }
}
const [game, outDir] = process.argv.slice(2);
const html = fs.readFileSync(game, 'utf8'), js = html.slice(html.indexOf('<script'));
const UI_ONLY = new Set(['清空', '已清空', '再点一次确认', '大人长按 3 秒打开设置']);
const texts = new Set();
for (const m of js.matchAll(/'([^'\n]*[一-鿿][^'\n]*)'/g)) {
  const t = m[1];
  if (/[<>$]/.test(t) || UI_ONLY.has(t)) continue;
  texts.add(t);
}
fs.mkdirSync(outDir, { recursive: true });
const tmp = path.join(outDir, ENGINE === 'kokoro' ? '_tmp.wav' : '_tmp.mp3'), index = {};
[...texts].sort().forEach((text) => {
  const id = 'line-' + crypto.createHash('sha1').update(text).digest('hex').slice(0, 10), mp3 = path.join(outDir, id + '.mp3');
  index[id] = text;
  if (fs.existsSync(mp3) && !FORCE) return;
  tts(text, tmp);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af',
    'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3]);
  console.log(id, text);
});
fs.rmSync(tmp, { force: true });
fs.writeFileSync(path.join(outDir, 'lines.json'), JSON.stringify(index, null, 1));
console.log('DONE', Object.keys(index).length, 'lines');
