// Generate every voice line of 变变车 with `hyperframes tts` (Kokoro-82M, zf_xiaobei) and save MP3s.
// Usage: node gen_voice.js <game.html> <outDir>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [game, outDir] = process.argv.slice(2);
const html = fs.readFileSync(game, 'utf8');
const LEVELS = JSON.parse(html.match(/const LEVELS = (\[.*?\]);/s)[1]);
const VEH = { race: '赛车', boat: '小船', bike: '自行车', truck: '大轮车', plane: '飞机', monster: '怪兽卡车' };
const lines = {};
for (const [k, v] of Object.entries(VEH)) lines['veh-' + k] = v;
Object.assign(lines, {
  'hint-road-plane': '飞机要降落啦，换赛车！',
  'hint-road-boat': '小船上不了岸，换赛车！',
  'hint-mud': '泥巴路太滑了，换怪兽卡车！',
  'hint-mountain': '山太高了，车开不上去，换飞机！',
  'hint-water': '有小河！换小船！',
  'hint-bridge': '小木桥太窄了，换自行车！',
  'hint-sand': '沙子太软了，换大轮车！',
  'praise-1': '好快呀！', 'praise-2': '对啦！', 'praise-3': '真棒！',
  'finish': '到终点啦！真棒！',
  'bedtime': '小车要回家睡觉啦，明天再来玩吧',
});
LEVELS.forEach((l, i) => { lines['level-' + String(i + 1).padStart(3, '0')] = `第${i + 1}关，${l.name}，出发啦！`; });
fs.mkdirSync(outDir, { recursive: true });
const tmp = path.join(outDir, '_tmp.wav');
const index = {};
for (const [id, text] of Object.entries(lines)) {
  const mp3 = path.join(outDir, id + '.mp3');
  index[id] = text;
  if (fs.existsSync(mp3)) continue;
  execFileSync('npx', ['-y', 'hyperframes@0.10.29', 'tts', text, '--voice', 'zf_xiaobei', '--speed', '0.9', '-o', tmp], { stdio: 'ignore' });
  // trim silence, even the loudness, small mono MP3
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af',
    'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3]);
  console.log(id, text);
}
fs.rmSync(tmp, { force: true });
fs.writeFileSync(path.join(outDir, 'lines.json'), JSON.stringify(index, null, 1));
console.log('DONE', Object.keys(index).length, 'lines');
