# 变变车 (bianbianche)

3D chase-camera driving game in one file, `index.html`, on three.js r128 from cdnjs.

## How it works

- The one rule is in `advance()`: a vehicle that can't handle the next stretch stops at its edge until the child switches. Terrain rules are in `TERRAIN` (`ok`, `want`, `hint` per terrain).
- 100 levels live between `/*LEVELS-START*/` and `/*LEVELS-END*/`. They were designed by agents from `levels/SPEC.md` (`levels/levels_*.json`); edit the JSON and re-embed rather than hand-editing the block.
- Courses are seeded per level (`rng(seed)`, `setCurve(n)`, `makeCourse`), so a level always looks the same. Roads are only gently curved on purpose: the child doesn't steer.
- Each level shows only the vehicle buttons it needs (`NEED` map plus the racing car). `setVeh` ignores hidden vehicles.
- Audio sits between `/*AUDIO-START*/` and `/*AUDIO-END*/`: `VOICE_CLIPS` keyed by the Chinese text, `SFX_CLIPS` for effects. `say()` plays a clip or stays silent.

## Commands

```bash
cd games/bianbianche/tests
npm pack three@0.128.0 && mkdir -p three && tar -xzf three-0.128.0.tgz -C three   # once; cdnjs is blocked here
node tlv.js 1,14,100     # play levels to the finish, prints buttons and errors
node tmtn.js             # mountain needs the plane
node t3d.js never        # never switching stays stuck
node tclip.js            # recorded clips play, no machine voice
node tmusic.js           # music on, toggle works
```

Regenerate voice after any text change, from `games/bianbianche/audio/` (steps and venv setup in `audio/README.md`): `EDGE_TTS=$PWD/venv/bin/edge-tts node gen_voice.js ../index.html voice` (edge-tts XiaoxiaoNeural; only makes missing clips, `FORCE=1` remakes all), then `python3 embed_audio.py ../index.html .`.

## Gotchas

- Tests use `--use-gl=swiftshader`; WebGL screenshots are slow, keep runs to a few levels.
- `course` isn't a global; read state through `window.__said` and the DOM in tests.
- The page is about 2.7 MB because clips are embedded; the artifact limit is 16 MB.
