# 变变车 audio

Recorded voice lines and sound effects, embedded into `../index.html` as base64 (the page stays a single file).

- `voice/`: every spoken line (vehicle names, hints, praise, finish, bedtime, and the 100 level intros), made with
  [HyperFrames](https://www.npmjs.com/package/hyperframes) `tts` (local Kokoro-82M model, Chinese voice `zf_xiaobei`, speed 0.9),
  trimmed and loudness-normalised with ffmpeg. `voice/lines.json` maps each file to its text.
- `sfx/`: pop, whoosh-short, click-soft, sparkle and chime from the sound effects bundled with HyperFrames (Apache-2.0).

Regenerate after changing a line or a level name:

```bash
python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile
HYPERFRAMES_PYTHON=$PWD/venv/bin/python node gen_voice.js ../index.html voice   # only makes missing files; delete a file to redo it
python3 embed_audio.py ../index.html .
```

The game never uses the browser's built-in speech voice: a line with no clip stays silent (and logs a console warning), so regenerate after any text change.
