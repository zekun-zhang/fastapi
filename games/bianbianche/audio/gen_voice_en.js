// Generate the English voice lines of 变变车 with `hyperframes tts` (Kokoro-82M, af_heart) as small MP3s.
// Reads the Chinese lines from voice/lines.json (id -> zh), translates them with the table below,
// and writes voice-en/<id>.mp3 plus voice-en/lines.json (id -> {zh, en}). Existing MP3s are skipped,
// so delete a file to remake it after editing its English.
// Usage: HYPERFRAMES_PYTHON=<venv python with kokoro-onnx> HYPERFRAMES_TELEMETRY=0 node gen_voice_en.js [voice/lines.json] [voice-en]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const here = __dirname;
const [src = path.join(here, 'voice', 'lines.json'), outDir = path.join(here, 'voice-en')] = process.argv.slice(2);
const zh = JSON.parse(fs.readFileSync(src, 'utf8'));

const EN = {
  'veh-race': 'Racing car.',
  'veh-boat': 'Boat.',
  'veh-bike': 'Bike.',
  'veh-truck': 'Big truck.',
  'veh-plane': 'Plane.',
  'veh-monster': 'Monster truck.',
  'hint-road-plane': 'The plane is landing! Pick the racing car!',
  'hint-road-boat': "The boat can't go on land! Pick the racing car!",
  'hint-mud': 'The mud is so slippery! Pick the monster truck!',
  'hint-mountain': 'The mountain is too high for cars! Pick the plane!',
  'hint-water': 'A river! Pick the boat!',
  'hint-bridge': 'The little bridge is too narrow! Pick the bike!',
  'hint-sand': 'The sand is too soft! Pick the big truck!',
  'praise-1': 'So fast!',
  'praise-2': "That's right!",
  'praise-3': 'Great job!',
  'finish': 'We made it to the finish! Great job!',
  'bedtime': "The little car is going home to sleep. Let's play again tomorrow!",
};

// Level names, in order (level-001 ... level-100).
const LEVEL_NAMES = [
  'By the River', 'Bay Boat Ride', 'Candy River', 'Sunset River', 'Leafy Stream',
  'Snowy Bridge', 'River and Bridge', 'Woodland Bridge', 'Bay Cruise', 'Candy Rope Bridge',
  'In the Desert', 'Red Leaf Bridge', 'Sand Hill Bridge', 'Pine Tree Sand', 'Coconut Beach',
  'Little Plane', 'Over Snowy Peaks', 'Sand Mountain Plane', 'Big Forest Adventure', 'Candy Mountain',
  'Maple Valley', 'Island Flight', 'Evening Desert', 'Icy River Bridge', 'Sunset Drive',
  'Island Dock', 'Sunset Boat', 'Over the Lighthouse', 'Cotton Candy Bay', 'Round the Island',
  'Cedar Tree Bridge', 'Icy River Boat', 'Snowman Hilltop', 'Mountain Meadow', 'Cozy Cabin',
  'Camel Dunes', 'Desert Pond Boat', 'Pyramid Hill', 'Cactus Bridge', 'Treasure Found',
  'Squirrel River', 'Mushroom Rope Bridge', 'Candy Castle', 'Maple Leaf Flight', 'Forest Picnic',
  'Rainbow Bridge', 'Long Winter Run', 'Sunset Sand Sea', 'Sea Breeze Home', 'Colorful Adventure',
  'Load the Watermelons', 'Watermelon Sand Hills', 'Watermelon Rope Bridge', 'Sunset Watermelon Run', 'Sharing Watermelons',
  'Snowman Lost His Hat', 'Pine Forest Hat Hunt', 'Hat in the Leaves', 'Candy Shop Hat', "Snowman's New Hat",
  "Little Bear's Basket", "Little Bear's Boat Ride", 'Honey for Little Bear', 'Sandy Picnic Blanket', 'Starry Picnic',
  'Little Marshmallow River', 'Chocolate Sand Hills', 'Rainbow Candy Bridge', 'Ice Cream Mountain', 'Big Candy Parade',
  'Lighthouse Start', 'Sunset Dune Flight', 'Red Leaf Canyon', 'Pine Path Home', 'Home for Fireworks',
  'Seagull Crossing', 'Maple Rope Bridge', 'Camel Bell Dunes', 'Over the Cedars', 'Dandelion Picnic',
  'Marshmallow River', "Squirrel's Little Bridge", 'Sunset Sandy Bay', 'Icy Lake Ferry', 'Cactus Canyon',
  'Windmill Lane', 'Coconut Island Boat', 'Pumpkin Patch Path', 'Rainbow Candy Hill', 'Mushroom Forest Trail',
  'Sunset Ferry', 'Sled Hill', 'Seashell Beach', 'Desert Pyramids', 'Little Lamb Hill',
  'Chestnut Rope Bridge', 'Lollipop Bay', 'Owl Mountain', 'Sunset Airport', 'Around the World Adventure',
];
if (new Set(LEVEL_NAMES).size !== LEVEL_NAMES.length) throw new Error('level names must be distinct');
LEVEL_NAMES.forEach((name, i) => { EN['level-' + String(i + 1).padStart(3, '0')] = `Level ${i + 1}, ${name}, let's go!`; });

fs.mkdirSync(outDir, { recursive: true });
const tmp = path.join(outDir, '_tmp.wav'), index = {};
for (const [id, text] of Object.entries(zh)) {
  const en = EN[id];
  if (!en) throw new Error('no English for ' + id);
  index[id] = { zh: text, en };
  const mp3 = path.join(outDir, id + '.mp3');
  if (fs.existsSync(mp3)) continue;
  execFileSync('npx', ['-y', 'hyperframes@0.10.29', 'tts', en, '--voice', 'af_heart', '--speed', '0.9', '-o', tmp], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af',
    'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3]);
  console.log(id, en);
}
fs.rmSync(tmp, { force: true });
fs.writeFileSync(path.join(outDir, 'lines.json'), JSON.stringify(index, null, 1) + '\n');
console.log('DONE', Object.keys(index).length, 'lines');
