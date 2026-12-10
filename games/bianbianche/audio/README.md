# 变变车 audio

Recorded voice lines and sound effects, embedded into `../index.html` as base64 (the page stays a single file).

- `voice/`: every spoken line (vehicle names, hints, praise, finish, bedtime, and the 100 level intros), made with
  [HyperFrames](https://www.npmjs.com/package/hyperframes) `tts` (local Kokoro-82M model, Chinese voice `zf_xiaobei`, speed 0.9),
  trimmed and loudness-normalised with ffmpeg. `voice/lines.json` maps each file to its text.
- `sfx/`: pop, whoosh-short, sparkle and chime from the sound effects bundled with HyperFrames (Apache-2.0); the car sounds
  (horn, bicycle bell, splash, mud, and engine loops for the racing car, big-wheel truck, monster truck, boat and plane) are
  recordings from OpenGameArt, CC0 only, listed with page, author and license in `sfx/CREDITS.md`.
  `process_sfx.py` turns the downloads into these files (gentle loudness, mono MP3; engine loops are crossfaded and padded
  with 0.1 s of wrap-around on each side so the game loops `[0.1, 0.1 + period]` without a click).

Regenerate after changing a line or a level name:

```bash
python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile
HYPERFRAMES_PYTHON=$PWD/venv/bin/python node gen_voice.js ../index.html voice   # only makes missing files; delete a file to redo it
python3 embed_audio.py ../index.html .
```

Car sounds: download the files in `sfx/CREDITS.md` (each into its own folder, see the top of `process_sfx.py`), then
`python3 -I process_sfx.py <download dir> sfx && python3 embed_audio.py ../index.html .`. If you change a loop's length,
update its `period` in `ENGINE` in `../index.html`.

The game never uses the browser's built-in speech voice: a line with no clip stays silent (and logs a console warning), so regenerate after any text change.
