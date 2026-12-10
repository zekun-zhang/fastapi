// Generate the English voice lines of 小小工地 with `hyperframes tts` (Kokoro-82M, af_heart) as small MP3s.
// The Chinese lines are extracted exactly as in gen_voice.js (every Chinese string literal in the game's
// script, minus UI-only labels); files are named line-<sha1(zh)[:10]>.mp3 so they match the Chinese set.
// English comes from the table below (mostly from ../i18n/strings.json, with vehicle names unified).
// Existing MP3s are skipped; delete a file to remake it after editing its English.
// Usage: HYPERFRAMES_PYTHON=<venv python with kokoro-onnx> HYPERFRAMES_TELEMETRY=0 node gen_voice_en.js [../index.html] [voice-en]
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const here = __dirname;
const [game = path.join(here, '..', 'index.html'), outDir = path.join(here, 'voice-en')] = process.argv.slice(2);
const html = fs.readFileSync(game, 'utf8'), js = html.slice(html.indexOf('<script'));
const UI_ONLY = new Set(['清空', '已清空', '再点一次确认', '大人长按 3 秒打开设置']);
const texts = new Set();
for (const m of js.matchAll(/'([^'\n]*[一-鿿][^'\n]*)'/g)) {
  const t = m[1];
  if (/[<>$]/.test(t) || UI_ONLY.has(t)) continue;
  texts.add(t);
}

const EN = {
  '修马路': 'Fix the road.',
  '盖房子': 'Build a house.',
  '挖掘机': 'Digger.',
  '翻斗车': 'Dump truck.',
  '压路机': 'Road roller.',
  '搅拌车': 'Cement mixer.',
  '塔吊': 'Crane.',
  '挖掘机，用大铲子挖土。': 'The digger digs up dirt with its big scoop.',
  '翻斗车，装满土，翘起车斗倒出来。': 'The dump truck fills up with dirt, then tips it all out.',
  '压路机，把路压得平平的。': 'The road roller makes the road nice and flat.',
  '水泥搅拌车，一边走一边转，转出水泥。': 'The cement mixer spins and spins as it drives. It mixes the cement!',
  '塔吊，站得高高的，能把很重的东西吊起来。': 'The crane is so tall! It can lift really heavy things.',
  '点一点挖掘机，去挖土': 'Tap the digger to dig some dirt.',
  '点一点挖掘机，挖个地基坑': 'Tap the digger to dig a hole for the house.',
  '轮到翻斗车啦，把土倒进坑里': "It's the dump truck's turn! Dump the dirt in the hole.",
  '压路机要来啦，点一点，把路压平': 'Here comes the road roller! Tap it to make the road flat.',
  '搅拌车要来啦，点一点': 'Here comes the cement mixer! Tap it!',
  '用手指把墙拖到地基上': 'Use your finger to slide the wall into place.',
  '再把屋顶拖到墙上': 'Now slide the roof onto the wall.',
  '点一点塔吊，把墙吊上去': 'Tap the crane to lift the wall up.',
  '点一点塔吊，把屋顶吊上去': 'Tap the crane to lift the roof up.',
  '塔吊来帮忙啦！': 'The crane is here to help!',
  '车斗装满啦！': 'The truck is full!',
  '坑填好啦！': 'The hole is all filled!',
  '路修好啦！': 'The road is fixed!',
  '地基坑挖好啦！': 'The hole is all dug!',
  '水泥灌好啦！': 'The cement is all poured!',
  '墙立起来啦！': 'The wall is up!',
  '房子盖好啦！': 'The house is done!',
  '做得好！': 'Nice work!',
  '真棒！': 'Great job!',
  '太厉害了！': 'Wow, amazing!',
  '新车开进车库啦！': 'New trucks drove into the garage!',
  '还没找到的车': "A truck we haven't found yet.",
  '去工地把它找出来吧': "Let's go find it at a building site!",
  '这个工地还在建设中，下次再来吧': "We're still building this one. Come back soon!",
  '小车要回家睡觉啦，明天再来玩吧': "The little car is going home to sleep. Let's play again tomorrow!",
};

fs.mkdirSync(outDir, { recursive: true });
const tmp = path.join(outDir, '_tmp.wav'), index = {};
[...texts].sort().forEach((text) => {
  const en = EN[text];
  if (!en) throw new Error('no English for ' + text);
  const id = 'line-' + crypto.createHash('sha1').update(text).digest('hex').slice(0, 10), mp3 = path.join(outDir, id + '.mp3');
  index[id] = { zh: text, en };
  if (fs.existsSync(mp3)) return;
  execFileSync('npx', ['-y', 'hyperframes@0.10.29', 'tts', en, '--voice', 'af_heart', '--speed', '0.9', '-o', tmp], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af',
    'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3]);
  console.log(id, en);
});
fs.rmSync(tmp, { force: true });
fs.writeFileSync(path.join(outDir, 'lines.json'), JSON.stringify(index, null, 1) + '\n');
console.log('DONE', Object.keys(index).length, 'lines');
