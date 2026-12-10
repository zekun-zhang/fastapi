# 变变车 (bianbianche)

3D chase-camera driving game in one file, `index.html`, on three.js r128 from cdnjs.

## How it works

- The one rule is in `advance()`: a vehicle that can't handle the next stretch stops at its edge until the child switches. Terrain rules are in `TERRAIN` (`ok`, `want`, `hint` per terrain).
- 100 levels live between `/*LEVELS-START*/` and `/*LEVELS-END*/`. They were designed by agents from `levels/SPEC.md` (`levels/levels_*.json`); edit the JSON and re-embed rather than hand-editing the block.
- Courses are seeded per level (`rng(seed)`, `setCurve(n)`, `makeCourse`), so a level always looks the same. Roads are only gently curved on purpose: the child doesn't steer.
- Each level shows only the vehicle buttons it needs (`NEED` map plus the racing car). `setVeh` ignores hidden vehicles.
- Audio sits between `/*AUDIO-START*/` and `/*AUDIO-END*/`: `VOICE_CLIPS` keyed by the Chinese text, `SFX_CLIPS` for effects. `say()` plays a clip or stays silent.
- Car sounds are recorded clips from OpenGameArt (CC0 only, `audio/sfx/CREDITS.md`), played through `fx()`: `honk()` plays `horn` (the bike rings `bell`), `splash`/`mud` play on entering water/mud. The 音效 switch (`settings.fx`, on by default) gates them. Engine loops (`ENGINE` map, one per vehicle, none for the bike) play only with the 发动机声 switch (`settings.sound`, off by default) and swap on every vehicle change; `period` must match the clip (see `audio/process_sfx.py`). A missing clip stays silent; there's no oscillator fallback. `window.__sfx` (test hook) records what played.

## Commands

```bash
cd games/bianbianche/tests
npm pack three@0.128.0 && mkdir -p three && tar -xzf three-0.128.0.tgz -C three   # once; cdnjs is blocked here
node tlv.js 1,14,100     # play levels to the finish, prints buttons and errors
node tmtn.js             # level 16: mountain fills the view (rock pixels), truck stuck at its foot, plane flies over
node t3d.js never        # never switching stays stuck
node tclip.js            # recorded clips play, no machine voice
node tmusic.js           # music on, toggle works
node tsfx.js             # recorded car sounds embedded and played (horn, bell, splash, mud, engine loops)
node tend.js             # end screen: 下一关 is the default, counts down 5 s and starts by itself; 再开一次 below
```

Regenerate voice after any text change, from `games/bianbianche/audio/` (steps and venv setup in `audio/README.md`): `EDGE_TTS=$PWD/venv/bin/edge-tts node gen_voice.js ../index.html voice` (edge-tts XiaoxiaoNeural; only makes missing clips, `FORCE=1` remakes all), then `python3 embed_audio.py ../index.html .`.

## Gotchas

- Tests use `--use-gl=swiftshader`; WebGL screenshots are slow, keep runs to a few levels.
- `course` isn't a global; read state through `window.__said` and the DOM in tests.
- The page is about 2.8 MB because clips are embedded; the artifact limit is 16 MB.
